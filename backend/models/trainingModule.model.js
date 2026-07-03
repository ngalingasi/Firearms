const httpStatus = require('http-status');
const { query } = require('../config/database');
const ApiError = require('../utils/ApiError');
const { buildPagination } = require('../utils/paginate');

const SELECT_COLS = `
  m.*,
  wt.name AS weapon_type_name,
  s.title AS syllabus_title,
  t.name  AS topic_name`;

const FROM_JOINS = `
  FROM training_modules m
  LEFT JOIN weapon_types wt ON wt.weapon_type_id = m.weapon_type_id
  LEFT JOIN syllabuses  s  ON s.syllabus_id      = m.syllabus_id
  LEFT JOIN topics      t  ON t.topic_id         = m.topic_id`;

const assertCodeAvailable = async (code, excludeId = null) => {
  if (!code) return;
  const params = [code];
  let sql = 'SELECT module_id FROM training_modules WHERE code=?';
  if (excludeId) { sql += ' AND module_id<>?'; params.push(excludeId); }
  const dup = await query(sql, params);
  if (dup.length) throw new ApiError(httpStatus.BAD_REQUEST, 'A training module with this code already exists');
};

const createTrainingModule = async (body, creatorId) => {
  const {
    code = null, name, description = null, mask_weight = null, weapon_type_id = null,
    syllabus_id = null, topic_id = null, is_active = true,
  } = body;
  if (!name) throw new ApiError(httpStatus.BAD_REQUEST, 'name is required');
  await assertCodeAvailable(code);

  const r = await query(
    `INSERT INTO training_modules
       (code, name, description, mask_weight, weapon_type_id, syllabus_id, topic_id, is_active, created_by)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [code, name, description, mask_weight, weapon_type_id, syllabus_id, topic_id, is_active ? 1 : 0, creatorId]
  );
  return getTrainingModuleById(r.insertId);
};

const getTrainingModules = async ({ page, limit, weapon_type_id, syllabus_id, is_active, search }) => {
  const { limit: l, offset, paginate } = buildPagination(page, limit);
  let where = '1=1'; const params = [];
  if (weapon_type_id !== undefined) { where += ' AND m.weapon_type_id=?'; params.push(weapon_type_id); }
  if (syllabus_id !== undefined)    { where += ' AND m.syllabus_id=?';    params.push(syllabus_id); }
  if (is_active !== undefined)      { where += ' AND m.is_active=?';      params.push(is_active ? 1 : 0); }
  if (search)                       { where += ' AND (m.name LIKE ? OR m.code LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }

  const [{ total }] = await query(`SELECT COUNT(*) AS total ${FROM_JOINS} WHERE ${where}`, params);
  const rows = await query(
    `SELECT ${SELECT_COLS} ${FROM_JOINS} WHERE ${where} ORDER BY m.created_at DESC LIMIT ? OFFSET ?`,
    [...params, l, offset]
  );
  return paginate(rows, total);
};

const getTrainingModuleById = async (id) => {
  const [row] = await query(`SELECT ${SELECT_COLS} ${FROM_JOINS} WHERE m.module_id=?`, [id]);
  if (!row) throw new ApiError(httpStatus.NOT_FOUND, 'Training module not found');
  return row;
};

const updateTrainingModule = async (id, body, updaterId) => {
  await getTrainingModuleById(id);
  const { code, name, description, mask_weight, weapon_type_id, syllabus_id, topic_id, is_active } = body;
  if (code !== undefined) await assertCodeAvailable(code, id);

  const fields = []; const params = [];
  const set = (col, val) => { if (val !== undefined) { fields.push(`${col}=?`); params.push(val); } };
  set('code', code); set('name', name); set('description', description); set('mask_weight', mask_weight);
  set('weapon_type_id', weapon_type_id); set('syllabus_id', syllabus_id); set('topic_id', topic_id);
  if (is_active !== undefined) { fields.push('is_active=?'); params.push(is_active ? 1 : 0); }
  fields.push('updated_by=?'); params.push(updaterId);

  if (fields.length) {
    params.push(id);
    await query(`UPDATE training_modules SET ${fields.join(', ')} WHERE module_id=?`, params);
  }
  return getTrainingModuleById(id);
};

// Explicit activate/deactivate helpers per requirement #4
const setModuleActive = async (id, isActive, updaterId) =>
  updateTrainingModule(id, { is_active: !!isActive }, updaterId);

const deleteTrainingModule = async (id) => {
  await getTrainingModuleById(id);
  await query('DELETE FROM training_modules WHERE module_id=?', [id]);
};

module.exports = {
  createTrainingModule, getTrainingModules, getTrainingModuleById,
  updateTrainingModule, setModuleActive, deleteTrainingModule,
};
