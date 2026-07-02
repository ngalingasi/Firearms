const httpStatus = require('http-status');
const { query } = require('../config/database');
const ApiError = require('../utils/ApiError');
const { buildPagination } = require('../utils/paginate');
const {
  SYLLABUS_STATUSES,
  SYLLABUS_STATUS_TRANSITIONS,
} = require('../config/statuses');

// ─────────────────────────── Syllabuses ───────────────────────────

const SYLLABUS_SELECT = `
  s.*,
  u.full_name AS created_by_name,
  (SELECT COUNT(*) FROM topics t WHERE t.syllabus_id = s.syllabus_id) AS topic_count`;

const SYLLABUS_JOINS = `
  FROM syllabuses s
  LEFT JOIN users u ON u.user_id = s.created_by`;

const createSyllabus = async (body, creatorId) => {
  const {
    title, description = null, duration = null, objectives = null,
    status = SYLLABUS_STATUSES.DRAFT,
  } = body;
  if (!title) throw new ApiError(httpStatus.BAD_REQUEST, 'title is required');

  const r = await query(
    `INSERT INTO syllabuses (title, description, duration, objectives, status, created_by)
     VALUES (?,?,?,?,?,?)`,
    [title, description, duration, objectives, status, creatorId]
  );
  return getSyllabusById(r.insertId);
};

const getSyllabuses = async ({ page, limit, status, search }) => {
  const { limit: l, offset, paginate } = buildPagination(page, limit);
  let where = '1=1'; const params = [];
  if (status) { where += ' AND s.status=?'; params.push(status); }
  if (search) { where += ' AND s.title LIKE ?'; params.push(`%${search}%`); }

  const [{ total }] = await query(`SELECT COUNT(*) AS total ${SYLLABUS_JOINS} WHERE ${where}`, params);
  const rows = await query(
    `SELECT ${SYLLABUS_SELECT} ${SYLLABUS_JOINS} WHERE ${where} ORDER BY s.created_at DESC LIMIT ? OFFSET ?`,
    [...params, l, offset]
  );
  return paginate(rows, total);
};

const getSyllabusById = async (id) => {
  const [row] = await query(`SELECT ${SYLLABUS_SELECT} ${SYLLABUS_JOINS} WHERE s.syllabus_id=?`, [id]);
  if (!row) throw new ApiError(httpStatus.NOT_FOUND, 'Syllabus not found');
  return row;
};

const updateSyllabus = async (id, body, updaterId) => {
  const existing = await getSyllabusById(id);
  const { title, description, duration, objectives, status } = body;

  if (status && status !== existing.status) {
    const allowed = SYLLABUS_STATUS_TRANSITIONS[existing.status] || [];
    if (!allowed.includes(status)) {
      throw new ApiError(httpStatus.BAD_REQUEST, `Cannot transition syllabus from ${existing.status} to ${status}`);
    }
  }

  const fields = []; const params = [];
  const set = (col, val) => { if (val !== undefined) { fields.push(`${col}=?`); params.push(val); } };
  set('title', title); set('description', description); set('duration', duration);
  set('objectives', objectives); set('status', status);
  fields.push('updated_by=?'); params.push(updaterId);

  if (fields.length) {
    params.push(id);
    await query(`UPDATE syllabuses SET ${fields.join(', ')} WHERE syllabus_id=?`, params);
  }
  return getSyllabusById(id);
};

const deleteSyllabus = async (id) => {
  await getSyllabusById(id);
  await query('DELETE FROM syllabuses WHERE syllabus_id=?', [id]);
};

// ─────────────────────────── Topics ───────────────────────────

const TOPIC_SELECT = `t.*, s.title AS syllabus_title`;
const TOPIC_JOINS = `
  FROM topics t
  LEFT JOIN syllabuses s ON s.syllabus_id = t.syllabus_id`;

const createTopic = async (body, creatorId) => {
  const {
    syllabus_id, name, description = null, learning_objectives = null,
    estimated_duration = null, sequence_order = null,
  } = body;
  if (!syllabus_id) throw new ApiError(httpStatus.BAD_REQUEST, 'syllabus_id is required');
  if (!name) throw new ApiError(httpStatus.BAD_REQUEST, 'name is required');

  await getSyllabusById(syllabus_id); // validates existence

  let order = sequence_order;
  if (order === null || order === undefined) {
    const [{ maxOrder }] = await query(
      'SELECT COALESCE(MAX(sequence_order), 0) AS maxOrder FROM topics WHERE syllabus_id=?',
      [syllabus_id]
    );
    order = maxOrder + 1;
  }

  const r = await query(
    `INSERT INTO topics
       (syllabus_id, name, description, learning_objectives, estimated_duration, sequence_order, created_by)
     VALUES (?,?,?,?,?,?,?)`,
    [syllabus_id, name, description, learning_objectives, estimated_duration, order, creatorId]
  );
  return getTopicById(r.insertId);
};

const getTopics = async ({ syllabus_id, search } = {}) => {
  let where = '1=1'; const params = [];
  if (syllabus_id) { where += ' AND t.syllabus_id=?'; params.push(syllabus_id); }
  if (search)       { where += ' AND t.name LIKE ?';   params.push(`%${search}%`); }
  return query(
    `SELECT ${TOPIC_SELECT} ${TOPIC_JOINS} WHERE ${where} ORDER BY t.syllabus_id, t.sequence_order`,
    params
  );
};

const getTopicById = async (id) => {
  const [row] = await query(`SELECT ${TOPIC_SELECT} ${TOPIC_JOINS} WHERE t.topic_id=?`, [id]);
  if (!row) throw new ApiError(httpStatus.NOT_FOUND, 'Topic not found');
  return row;
};

const updateTopic = async (id, body, updaterId) => {
  await getTopicById(id);
  const { name, description, learning_objectives, estimated_duration, sequence_order } = body;

  const fields = []; const params = [];
  const set = (col, val) => { if (val !== undefined) { fields.push(`${col}=?`); params.push(val); } };
  set('name', name); set('description', description); set('learning_objectives', learning_objectives);
  set('estimated_duration', estimated_duration); set('sequence_order', sequence_order);
  fields.push('updated_by=?'); params.push(updaterId);

  if (fields.length) {
    params.push(id);
    await query(`UPDATE topics SET ${fields.join(', ')} WHERE topic_id=?`, params);
  }
  return getTopicById(id);
};

const deleteTopic = async (id) => {
  await getTopicById(id);
  await query('DELETE FROM topics WHERE topic_id=?', [id]);
};

module.exports = {
  createSyllabus, getSyllabuses, getSyllabusById, updateSyllabus, deleteSyllabus,
  createTopic, getTopics, getTopicById, updateTopic, deleteTopic,
};
