/**
 * gfsCode.controller.js
 *
 * GFS codes (saved list) and the check that the GePG Middleware knows them.
 */

'use strict';

const httpStatus = require('http-status');
const catchAsync = require('../utils/catchAsync');
const gfsCodeModel = require('../models/gfsCode.model');
const middleware = require('../services/gepgMiddleware');

// each code, and (when the Middleware can be asked) whether it is linked to Firearms there.
// GePG refuses a bill whose GFS code is not linked, so this is the early warning.
const listGfsCodes = catchAsync(async (req, res) => {
  const codes = await gfsCodeModel.list(req.query);
  if (req.query.check !== '1' || middleware.notReady()) {
    return res.json(req.query.check === '1' ? codes.map((c) => ({ ...c, linked_in_middleware: null })) : codes);
  }
  const remote = await middleware.listGfsCodes(req.user.user_id);
  if (!remote.ok || !remote.data || !Array.isArray(remote.data.data)) {
    return res.json(codes.map((c) => ({ ...c, linked_in_middleware: null })));
  }
  const linked = new Set(remote.data.data.map((c) => String(c.code)));
  res.json(codes.map((c) => ({ ...c, linked_in_middleware: linked.has(String(c.code)) })));
});

// whether the Middleware has this code linked to Firearms: true / false, or null when it cannot be asked
async function linkedInMiddleware(code, userId) {
  if (middleware.notReady()) return null;
  const remote = await middleware.listGfsCodes(userId);
  if (!remote.ok || !remote.data || !Array.isArray(remote.data.data)) return null;
  return remote.data.data.some((c) => String(c.code) === String(code));
}

const createGfsCode = catchAsync(async (req, res) => {
  const created = await gfsCodeModel.create({ ...req.body, created_by: req.user.user_id });
  const linked = await linkedInMiddleware(created.code, req.user.user_id);
  res.status(httpStatus.CREATED).json({
    ...created,
    linked_in_middleware: linked,
    // GePG refuses bills whose code is not linked to Firearms, so say so now rather than at the first invoice
    warning: linked === false
      ? `The GePG Middleware does not have ${created.code} linked to Firearms yet. Ask the Middleware admin to add it and link it (GFS Codes page), or invoices using it will be refused.`
      : null,
  });
});

const updateGfsCode = catchAsync(async (req, res) => {
  res.json(await gfsCodeModel.update(req.params.gfsId, req.body || {}));
});

module.exports = { listGfsCodes, createGfsCode, updateGfsCode };
