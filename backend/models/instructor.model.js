const httpStatus = require('http-status');
const { query } = require('../config/database');
const ApiError = require('../utils/ApiError');
const { buildPagination } = require('../utils/paginate');
const { INSTRUCTOR_STATUSES } = require('../config/statuses');

const SELECT_COLS = `
  i.*,
  u.full_name AS linked_user_name,
  tc.name AS center_name`;

const FROM_JOINS = `
  FROM instructors i
  LEFT JOIN users u ON u.user_id = i.user_id
  LEFT JOIN training_centers tc ON tc.center_id = i.center_id`;

const createInstructor = async (body, creatorId) => {
  const {
    user_id = null, center_id = null, full_name, contact_phone = null, contact_email = null,
    certification = null, status = INSTRUCTOR_STATUSES.ACTIVE,
  } = body;
  if (!full_name) throw new ApiError(httpStatus.BAD_REQUEST, 'full_name is required');

  const r = await query(
    `INSERT INTO instructors (user_id, center_id, full_name, contact_phone, contact_email, certification, status, created_by)
     VALUES (?,?,?,?,?,?,?,?)`,
    [user_id, center_id, full_name, contact_phone, contact_email, certification, status, creatorId]
  );
  return getInstructorById(r.insertId);
};

const getInstructors = async ({ page, limit, center_id, status, search } = {}) => {
  const { limit: l, offset, paginate } = buildPagination(page, limit);
  let where = '1=1'; const params = [];
  if (center_id) { where += ' AND i.center_id=?'; params.push(center_id); }
  if (status)    { where += ' AND i.status=?';    params.push(status); }
  if (search)    { where += ' AND (i.full_name LIKE ? OR i.contact_phone LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }

  const [{ total }] = await query(`SELECT COUNT(*) AS total ${FROM_JOINS} WHERE ${where}`, params);
  const rows = await query(
    `SELECT ${SELECT_COLS} ${FROM_JOINS} WHERE ${where} ORDER BY i.full_name LIMIT ? OFFSET ?`,
    [...params, l, offset]
  );
  return paginate(rows, total);
};

const getInstructorById = async (id) => {
  const [row] = await query(`SELECT ${SELECT_COLS} ${FROM_JOINS} WHERE i.instructor_id=?`, [id]);
  if (!row) throw new ApiError(httpStatus.NOT_FOUND, 'Instructor not found');
  return row;
};

const updateInstructor = async (id, body, updaterId) => {
  await getInstructorById(id);
  const { user_id, center_id, full_name, contact_phone, contact_email, certification, status } = body;

  const fields = []; const params = [];
  const set = (col, val) => { if (val !== undefined) { fields.push(`${col}=?`); params.push(val); } };
  set('user_id', user_id); set('center_id', center_id); set('full_name', full_name); set('contact_phone', contact_phone);
  set('contact_email', contact_email); set('certification', certification); set('status', status);
  fields.push('updated_by=?'); params.push(updaterId);

  if (fields.length) {
    params.push(id);
    await query(`UPDATE instructors SET ${fields.join(', ')} WHERE instructor_id=?`, params);
  }
  return getInstructorById(id);
};

const deleteInstructor = async (id) => {
  await getInstructorById(id);
  await query('DELETE FROM instructors WHERE instructor_id=?', [id]);
};

module.exports = {
  createInstructor, getInstructors, getInstructorById, updateInstructor, deleteInstructor,
};
