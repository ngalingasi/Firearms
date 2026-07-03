const httpStatus = require('http-status');
const { query } = require('../config/database');
const ApiError = require('../utils/ApiError');
const { buildPagination } = require('../utils/paginate');
const { TRAINING_CENTER_STATUSES } = require('../config/statuses');

// ── Regions (lookup, seeded with all Tanzania regions) ──────────────────────
const getRegions = async () => query('SELECT * FROM regions ORDER BY zone, name');

// ── Training centers ─────────────────────────────────────────────────────────
const SELECT_COLS = `
  tc.*,
  r.name AS region_name,
  r.zone AS region_zone,
  u.full_name AS created_by_name`;

const FROM_JOINS = `
  FROM training_centers tc
  LEFT JOIN regions r ON r.region_id = tc.region_id
  LEFT JOIN users u ON u.user_id = tc.created_by`;

const createTrainingCenter = async (body, creatorId) => {
  const {
    name, region_id = null, address = null, contact_phone = null, contact_email = null,
    capacity = null, status = TRAINING_CENTER_STATUSES.ACTIVE,
  } = body;
  if (!name) throw new ApiError(httpStatus.BAD_REQUEST, 'name is required');

  const r = await query(
    `INSERT INTO training_centers (name, region_id, address, contact_phone, contact_email, capacity, status, created_by)
     VALUES (?,?,?,?,?,?,?,?)`,
    [name, region_id, address, contact_phone, contact_email, capacity, status, creatorId]
  );
  return getTrainingCenterById(r.insertId);
};

const getTrainingCenters = async ({ page, limit, region_id, status, search } = {}) => {
  const { limit: l, offset, paginate } = buildPagination(page, limit);
  let where = '1=1'; const params = [];
  if (region_id) { where += ' AND tc.region_id=?'; params.push(region_id); }
  if (status)    { where += ' AND tc.status=?';    params.push(status); }
  if (search)    { where += ' AND (tc.name LIKE ? OR tc.address LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }

  const [{ total }] = await query(`SELECT COUNT(*) AS total ${FROM_JOINS} WHERE ${where}`, params);
  const rows = await query(
    `SELECT ${SELECT_COLS} ${FROM_JOINS} WHERE ${where} ORDER BY tc.name LIMIT ? OFFSET ?`,
    [...params, l, offset]
  );
  return paginate(rows, total);
};

const getTrainingCenterById = async (id) => {
  const [row] = await query(`SELECT ${SELECT_COLS} ${FROM_JOINS} WHERE tc.center_id=?`, [id]);
  if (!row) throw new ApiError(httpStatus.NOT_FOUND, 'Training center not found');
  return row;
};

const updateTrainingCenter = async (id, body, updaterId) => {
  await getTrainingCenterById(id);
  const { name, region_id, address, contact_phone, contact_email, capacity, status } = body;

  const fields = []; const params = [];
  const set = (col, val) => { if (val !== undefined) { fields.push(`${col}=?`); params.push(val); } };
  set('name', name); set('region_id', region_id); set('address', address); set('contact_phone', contact_phone);
  set('contact_email', contact_email); set('capacity', capacity); set('status', status);
  fields.push('updated_by=?'); params.push(updaterId);

  if (fields.length) {
    params.push(id);
    await query(`UPDATE training_centers SET ${fields.join(', ')} WHERE center_id=?`, params);
  }
  return getTrainingCenterById(id);
};

const deleteTrainingCenter = async (id) => {
  await getTrainingCenterById(id);
  await query('DELETE FROM training_centers WHERE center_id=?', [id]);
};

module.exports = {
  getRegions,
  createTrainingCenter, getTrainingCenters, getTrainingCenterById,
  updateTrainingCenter, deleteTrainingCenter,
};
