/**
 * gepgMiddleware.js
 *
 * Client for the GePG Middleware (the bridge): send, check and cancel bills.
 * Ported from Bandari-tpfcs/Api/Helpers/gepgMiddleware.js, adapted to this
 * project's model/axios conventions. Behaviour is deliberately identical.
 *
 * Everything comes from .env (see .env.example):
 *   GEPG_MIDDLEWARE_ENABLED   true | false (off until go-live)
 *   GEPG_MIDDLEWARE_URL       https://middleware.tpfcs.co.tz
 *   GEPG_MIDDLEWARE_API_KEY   the Firearms key created on the Middleware's API Keys page
 */

'use strict';

const axios = require('axios');
const crypto = require('crypto');
const { insertIntegrationLog } = require('../models/integrationLog.model');

const INTEGRATION = 'gepg_middleware';

// the Middleware asks GePG before it answers a new bill, so give it time
const TIMEOUT_MS = 60000;

const MASKED_HEADER_KEYS = new Set(['authorization', 'x-api-key', 'api-key', 'secret', 'token', 'cookie', 'set-cookie']);
const MASKED_PAYLOAD_KEYS = new Set(['password', 'client_secret', 'secret', 'api_secret', 'api_secret_key', 'access_token', 'refresh_token', 'token']);

const maskHeaders = (headers = {}) => Object.fromEntries(
  Object.entries(headers).map(([k, v]) => [k, MASKED_HEADER_KEYS.has(k.toLowerCase()) ? '***MASKED***' : v])
);

const maskSensitive = (obj, depth = 0) => {
  if (depth > 8 || obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map((v) => maskSensitive(v, depth + 1));
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = MASKED_PAYLOAD_KEYS.has(k.toLowerCase()) ? '***MASKED***' : (typeof v === 'object' && v !== null ? maskSensitive(v, depth + 1) : v);
  }
  return out;
};

const baseUrl = () => String(process.env.GEPG_MIDDLEWARE_URL || '').trim().replace(/\/+$/, '');
const apiKey = () => String(process.env.GEPG_MIDDLEWARE_API_KEY || '').trim();
const isEnabled = () => String(process.env.GEPG_MIDDLEWARE_ENABLED || 'false').trim().toLowerCase() === 'true';

// null when ready to use, otherwise what to tell the user
function notReady() {
  if (!isEnabled()) return 'Sending to GePG is switched off (GEPG_MIDDLEWARE_ENABLED is not true on this server).';
  if (!baseUrl() || !apiKey()) return 'The GePG Middleware address or API key is not set on this server (GEPG_MIDDLEWARE_URL, GEPG_MIDDLEWARE_API_KEY).';
  return null;
}

// Every call is written to integration_logs, but a failed log insert must
// never change the outcome of a sent bill.
function writeLog({ method, url, body, response, error, started, context, userId }) {
  insertIntegrationLog({
    correlation_id: crypto.randomUUID(),
    integration: INTEGRATION,
    method: method.toUpperCase(),
    url,
    request_headers: maskHeaders({ 'X-Api-Key': apiKey(), 'Content-Type': 'application/json' }),
    request_payload: maskSensitive(body || null),
    response_status: response ? response.status : (error && error.response ? error.response.status : null),
    response_payload: response ? response.data : (error && error.response ? error.response.data : null),
    error_message: error ? String((error.response && error.response.data && error.response.data.message) || error.message).slice(0, 1000) : null,
    duration_ms: Date.now() - started,
    triggered_by: userId || null,
    context: context || null,
    status: error ? 'error' : 'success',
  }).catch((e) => console.error('[GePG Middleware] Could not write the integration log:', e.message));
}

// one call, always answered as { ok, status, data, message, code } - never thrown
async function call({ method, path, body, context, userId }) {
  const url = `${baseUrl()}${path}`;
  const started = Date.now();
  try {
    const response = await axios({
      method,
      url,
      data: body,
      timeout: TIMEOUT_MS,
      headers: { 'X-Api-Key': apiKey(), 'Content-Type': 'application/json', Accept: 'application/json' },
    });
    writeLog({ method, url, body, response, started, context, userId });
    const data = response.data;
    // the Middleware answers 200 with success:false in a few places; treat that as a refusal too
    const refused = data && data.success === false;
    return { ok: !refused, status: response.status, data, message: refused ? data.message : null, code: refused ? data.code : null };
  } catch (error) {
    writeLog({ method, url, body, error, started, context, userId });
    const data = error.response && error.response.data ? error.response.data : null;
    return {
      ok: false,
      status: error.response ? error.response.status : null,
      data,
      message: (data && data.message) || (error.code === 'ECONNABORTED' ? 'The Middleware did not answer in time' : error.message),
      code: data && data.code ? String(data.code) : null,
    };
  }
}

const path = (ref) => encodeURIComponent(String(ref));

module.exports = {
  isEnabled,
  notReady,
  // POST /api/v1/bills - creates the bill and submits it to GePG
  createBill: (payload, userId) => call({ method: 'post', path: '/api/v1/bills', body: payload, context: 'create_bill', userId }),
  // GET /api/v1/bills/:ref/status - the Middleware's own record of one bill
  getBillStatus: (ref, userId) => call({ method: 'get', path: `/api/v1/bills/${path(ref)}/status`, context: 'bill_status', userId }),
  // POST /api/v1/bills/status - up to 100 bills at once
  getBillStatuses: (refs, userId) => call({ method: 'post', path: '/api/v1/bills/status', body: { billIds: refs }, context: 'bill_statuses', userId }),
  // GET /api/v1/payments?billId=<ref> - the payments GePG has sent for one bill
  listPayments: (ref, userId) => call({ method: 'get', path: `/api/v1/payments?billId=${path(ref)}&limit=100`, context: 'bill_payments', userId }),
  // POST /api/v1/bills/:ref/cancel - answered only when GePG has confirmed the cancellation
  cancelBill: (ref, reason, userId) => call({ method: 'post', path: `/api/v1/bills/${path(ref)}/cancel`, body: { reason }, context: 'cancel_bill', userId }),
  // GET /api/v1/gfs-codes - the codes linked to Firearms on the Middleware
  listGfsCodes: (userId) => call({ method: 'get', path: '/api/v1/gfs-codes', context: 'gfs_codes', userId }),
};
