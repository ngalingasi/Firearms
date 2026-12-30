'use strict';

const { query } = require('../config/database');

/**
 * Insert one row into the existing integration_logs table (see
 * database/schema.sql — it already exists for the ERP integration;
 * this reuses it for GePG Middleware calls too, integration='gepg_middleware').
 */
const insertIntegrationLog = async (data) => {
  const r = await query(
    `INSERT INTO integration_logs
       (correlation_id, integration, method, url,
        request_headers, request_payload,
        response_status, response_payload,
        error_message, duration_ms, triggered_by, context, status)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      data.correlation_id,
      data.integration,
      data.method,
      data.url,
      data.request_headers  ? JSON.stringify(data.request_headers)  : null,
      data.request_payload  ? JSON.stringify(data.request_payload)  : null,
      data.response_status  ?? null,
      data.response_payload ? JSON.stringify(data.response_payload) : null,
      data.error_message    ?? null,
      data.duration_ms      ?? null,
      data.triggered_by     ?? null,
      data.context          ?? null,
      data.status           ?? 'pending',
    ]
  );
  return r.insertId;
};

module.exports = { insertIntegrationLog };
