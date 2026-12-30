/**
 * gfsCode.model.js
 *
 * GFS codes created once (System setup-style) and picked on invoice-item
 * catalog entries / invoice lines, instead of typed freehand — ported from
 * Bandari-tpfcs/Api/Models/GfsCodeModel.js, same rules.
 */

'use strict';

const httpStatus = require('http-status');
const { query } = require('../config/database');
const ApiError = require('../utils/ApiError');

// a GFS code is a number such as 140401
const CODE_PATTERN = /^\d{4,12}$/;

const list = ({ status, search } = {}) => {
  let sql = 'SELECT * FROM gfs_codes WHERE 1=1';
  const params = [];
  if (status) { sql += ' AND status = ?'; params.push(status); }
  if (search) { sql += ' AND (code LIKE ? OR description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  return query(`${sql} ORDER BY code`, params);
};

const getById = async (id) => (await query('SELECT * FROM gfs_codes WHERE gfs_id = ?', [id]))[0] || null;

const create = async ({ code, description, created_by }) => {
  const c = String(code || '').trim();
  const d = String(description || '').trim();
  if (!CODE_PATTERN.test(c)) throw new ApiError(httpStatus.BAD_REQUEST, 'The GFS code must be a number of 4 to 12 digits, for example 142201500001');
  if (!d) throw new ApiError(httpStatus.BAD_REQUEST, 'A description is required, so people can tell the codes apart');
  try {
    const r = await query('INSERT INTO gfs_codes (code, description, created_by) VALUES (?, ?, ?)', [c, d.slice(0, 255), created_by || null]);
    return getById(r.insertId);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw new ApiError(httpStatus.CONFLICT, `GFS code ${c} already exists`);
    throw error;
  }
};

const update = async (id, { description, status }) => {
  const existing = await getById(id);
  if (!existing) throw new ApiError(httpStatus.NOT_FOUND, 'GFS code not found');
  const fields = [];
  const params = [];
  if (description !== undefined) {
    if (!String(description).trim()) throw new ApiError(httpStatus.BAD_REQUEST, 'A description is required');
    fields.push('description = ?'); params.push(String(description).trim().slice(0, 255));
  }
  if (status !== undefined) {
    if (!['active', 'inactive'].includes(status)) throw new ApiError(httpStatus.BAD_REQUEST, 'status must be active or inactive');
    fields.push('status = ?'); params.push(status);
  }
  if (fields.length) await query(`UPDATE gfs_codes SET ${fields.join(', ')} WHERE gfs_id = ?`, [...params, id]);
  return getById(id);
};

// the codes (of those asked about) that exist and are active here; a line may only use one of these
const activeCodesIn = async (codes) => {
  const wanted = [...new Set((codes || []).map((c) => String(c || '').trim()).filter(Boolean))];
  if (wanted.length === 0) return [];
  const rows = await query(`SELECT code FROM gfs_codes WHERE status = 'active' AND code IN (${wanted.map(() => '?').join(',')})`, wanted);
  return rows.map((r) => r.code);
};

// throws a clear message when any of the codes is not an active GFS code
const assertUsable = async (codes) => {
  const wanted = [...new Set((codes || []).map((c) => String(c || '').trim()).filter(Boolean))];
  if (wanted.length === 0) return;
  const ok = new Set(await activeCodesIn(wanted));
  const bad = wanted.filter((c) => !ok.has(c));
  if (bad.length) throw new ApiError(httpStatus.BAD_REQUEST, `Unknown or inactive GFS code(s): ${bad.join(', ')}. Create or activate them under GFS Codes first.`);
};

module.exports = { list, getById, create, update, activeCodesIn, assertUsable, CODE_PATTERN };
