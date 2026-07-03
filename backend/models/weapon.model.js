const httpStatus = require('http-status');
const { query } = require('../config/database');
const ApiError = require('../utils/ApiError');
const { buildPagination } = require('../utils/paginate');
const { WEAPON_STATUSES } = require('../config/statuses');

// ─────────────────────────── Weapon Types (lookup) ───────────────────────────

const getWeaponTypes = async () => query('SELECT * FROM weapon_types ORDER BY name');

const createWeaponType = async (body, creatorId) => {
  const { name, description = null } = body;
  if (!name) throw new ApiError(httpStatus.BAD_REQUEST, 'name is required');
  const r = await query(
    'INSERT INTO weapon_types (name, description, created_by) VALUES (?,?,?)',
    [name, description, creatorId]
  );
  const [row] = await query('SELECT * FROM weapon_types WHERE weapon_type_id=?', [r.insertId]);
  return row;
};

const deleteWeaponType = async (id) => {
  await query('DELETE FROM weapon_types WHERE weapon_type_id=?', [id]);
};

// ─────────────────────────── Weapons ───────────────────────────

const SELECT_COLS = `
  w.*,
  wt.name AS weapon_type_name,
  c.full_name AS customer_full_name,
  c.company_name AS customer_company_name,
  u.full_name AS created_by_name`;

const FROM_JOINS = `
  FROM weapons w
  LEFT JOIN weapon_types wt ON wt.weapon_type_id = w.weapon_type_id
  LEFT JOIN customers c ON c.customer_id = w.customer_id
  LEFT JOIN users u ON u.user_id = w.created_by`;

const assertUniqueFields = async ({ serial_number, cfr_car_number }, excludeId = null) => {
  if (serial_number) {
    const params = [serial_number];
    let sql = 'SELECT weapon_id FROM weapons WHERE serial_number=?';
    if (excludeId) { sql += ' AND weapon_id<>?'; params.push(excludeId); }
    const dup = await query(sql, params);
    if (dup.length) throw new ApiError(httpStatus.BAD_REQUEST, 'A weapon with this serial_number already exists');
  }
  if (cfr_car_number) {
    const params = [cfr_car_number];
    let sql = 'SELECT weapon_id FROM weapons WHERE cfr_car_number=?';
    if (excludeId) { sql += ' AND weapon_id<>?'; params.push(excludeId); }
    const dup = await query(sql, params);
    if (dup.length) throw new ApiError(httpStatus.BAD_REQUEST, 'A weapon with this C.F.R/CAR number already exists');
  }
};

const createWeapon = async (body, creatorId) => {
  const {
    name, weapon_type_id = null, customer_id = null, serial_number, cfr_car_number = null,
    manufacturer = null, status = WEAPON_STATUSES.AVAILABLE, notes = null,
  } = body;
  if (!name) throw new ApiError(httpStatus.BAD_REQUEST, 'name is required');
  if (!serial_number) throw new ApiError(httpStatus.BAD_REQUEST, 'serial_number is required');

  await assertUniqueFields({ serial_number, cfr_car_number });

  const r = await query(
    `INSERT INTO weapons (name, weapon_type_id, customer_id, serial_number, cfr_car_number, manufacturer, status, notes, created_by)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [name, weapon_type_id, customer_id, serial_number, cfr_car_number, manufacturer, status, notes, creatorId]
  );
  return getWeaponById(r.insertId);
};

const getWeapons = async ({ page, limit, weapon_type_id, customer_id, status, search }) => {
  const { limit: l, offset, paginate } = buildPagination(page, limit);
  let where = '1=1'; const params = [];
  if (weapon_type_id) { where += ' AND w.weapon_type_id=?'; params.push(weapon_type_id); }
  if (customer_id)     { where += ' AND w.customer_id=?';    params.push(customer_id); }
  if (status)          { where += ' AND w.status=?';         params.push(status); }
  if (search) {
    where += ' AND (w.name LIKE ? OR w.serial_number LIKE ? OR w.cfr_car_number LIKE ? OR w.manufacturer LIKE ?)';
    const s = `%${search}%`; params.push(s, s, s, s);
  }
  const [{ total }] = await query(`SELECT COUNT(*) AS total ${FROM_JOINS} WHERE ${where}`, params);
  const rows = await query(
    `SELECT ${SELECT_COLS} ${FROM_JOINS} WHERE ${where} ORDER BY w.created_at DESC LIMIT ? OFFSET ?`,
    [...params, l, offset]
  );
  return paginate(rows, total);
};

const getWeaponById = async (id) => {
  const [row] = await query(`SELECT ${SELECT_COLS} ${FROM_JOINS} WHERE w.weapon_id=?`, [id]);
  if (!row) throw new ApiError(httpStatus.NOT_FOUND, 'Weapon not found');
  return row;
};

const updateWeapon = async (id, body, updaterId) => {
  await getWeaponById(id);
  const { name, weapon_type_id, customer_id, serial_number, cfr_car_number, manufacturer, status, notes } = body;

  await assertUniqueFields({ serial_number, cfr_car_number }, id);

  const fields = []; const params = [];
  const set = (col, val) => { if (val !== undefined) { fields.push(`${col}=?`); params.push(val); } };
  set('name', name); set('weapon_type_id', weapon_type_id); set('customer_id', customer_id);
  set('serial_number', serial_number); set('cfr_car_number', cfr_car_number);
  set('manufacturer', manufacturer); set('status', status); set('notes', notes);
  fields.push('updated_by=?'); params.push(updaterId);

  if (fields.length) {
    params.push(id);
    await query(`UPDATE weapons SET ${fields.join(', ')} WHERE weapon_id=?`, params);
  }
  return getWeaponById(id);
};

const deleteWeapon = async (id) => {
  await getWeaponById(id);
  await query('DELETE FROM weapons WHERE weapon_id=?', [id]);
};

module.exports = {
  getWeaponTypes, createWeaponType, deleteWeaponType,
  createWeapon, getWeapons, getWeaponById, updateWeapon, deleteWeapon,
};
