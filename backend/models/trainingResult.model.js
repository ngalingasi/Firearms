const httpStatus = require('http-status');
const { query } = require('../config/database');
const ApiError = require('../utils/ApiError');
const { buildPagination } = require('../utils/paginate');
const { CERTIFICATE_STATUSES } = require('../config/statuses');

const SELECT_COLS = `
  r.*,
  c.full_name AS customer_full_name,
  c.company_name AS customer_company_name,
  m.name AS module_name,
  sc.start_date AS schedule_start_date,
  sc.end_date AS schedule_end_date`;

const FROM_JOINS = `
  FROM training_results r
  LEFT JOIN training_participants p ON p.participant_id = r.participant_id
  LEFT JOIN customers c ON c.customer_id = p.customer_id
  LEFT JOIN training_modules m ON m.module_id = r.module_id
  LEFT JOIN training_schedules sc ON sc.schedule_id = r.schedule_id`;

const recordResult = async (body, creatorId) => {
  const {
    participant_id, schedule_id, module_id, score = null, grade = null,
    pass_status = null, instructor_remarks = null,
  } = body;
  if (!participant_id) throw new ApiError(httpStatus.BAD_REQUEST, 'participant_id is required');
  if (!schedule_id)    throw new ApiError(httpStatus.BAD_REQUEST, 'schedule_id is required');
  if (!module_id)      throw new ApiError(httpStatus.BAD_REQUEST, 'module_id is required');

  const dup = await query(
    'SELECT result_id FROM training_results WHERE participant_id=? AND module_id=?',
    [participant_id, module_id]
  );
  if (dup.length) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'A result already exists for this participant and module — use update instead');
  }

  const r = await query(
    `INSERT INTO training_results
       (participant_id, schedule_id, module_id, score, grade, pass_status, instructor_remarks, created_by)
     VALUES (?,?,?,?,?,?,?,?)`,
    [participant_id, schedule_id, module_id, score, grade, pass_status, instructor_remarks, creatorId]
  );
  return getResultById(r.insertId);
};

const getResults = async ({ page, limit, schedule_id, module_id, pass_status, certificate_status }) => {
  const { limit: l, offset, paginate } = buildPagination(page, limit);
  let where = '1=1'; const params = [];
  if (schedule_id)         { where += ' AND r.schedule_id=?';         params.push(schedule_id); }
  if (module_id)           { where += ' AND r.module_id=?';           params.push(module_id); }
  if (pass_status)         { where += ' AND r.pass_status=?';         params.push(pass_status); }
  if (certificate_status)  { where += ' AND r.certificate_status=?';  params.push(certificate_status); }

  const [{ total }] = await query(`SELECT COUNT(*) AS total ${FROM_JOINS} WHERE ${where}`, params);
  const rows = await query(
    `SELECT ${SELECT_COLS} ${FROM_JOINS} WHERE ${where} ORDER BY r.created_at DESC LIMIT ? OFFSET ?`,
    [...params, l, offset]
  );
  return paginate(rows, total);
};

const getResultById = async (id) => {
  const [row] = await query(`SELECT ${SELECT_COLS} ${FROM_JOINS} WHERE r.result_id=?`, [id]);
  if (!row) throw new ApiError(httpStatus.NOT_FOUND, 'Training result not found');
  return row;
};

const updateResult = async (id, body, updaterId) => {
  await getResultById(id);
  const { score, grade, pass_status, instructor_remarks } = body;

  const fields = []; const params = [];
  const set = (col, val) => { if (val !== undefined) { fields.push(`${col}=?`); params.push(val); } };
  set('score', score); set('grade', grade); set('pass_status', pass_status);
  set('instructor_remarks', instructor_remarks);
  fields.push('updated_by=?'); params.push(updaterId);

  if (fields.length) {
    params.push(id);
    await query(`UPDATE training_results SET ${fields.join(', ')} WHERE result_id=?`, params);
  }
  return getResultById(id);
};

const issueCertificate = async (id, certificateNumber, issuerId) => {
  const result = await getResultById(id);
  if (result.pass_status !== 'pass') {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Certificate can only be issued for a passing result');
  }
  if (!certificateNumber) throw new ApiError(httpStatus.BAD_REQUEST, 'certificate_number is required');

  const dup = await query('SELECT result_id FROM training_results WHERE certificate_number=?', [certificateNumber]);
  if (dup.length) throw new ApiError(httpStatus.BAD_REQUEST, 'certificate_number already in use');

  await query(
    `UPDATE training_results
       SET certificate_status=?, certificate_number=?, issued_at=NOW(), issued_by=?
     WHERE result_id=?`,
    [CERTIFICATE_STATUSES.ISSUED, certificateNumber, issuerId, id]
  );
  return getResultById(id);
};

const revokeCertificate = async (id, updaterId) => {
  await getResultById(id);
  await query(
    'UPDATE training_results SET certificate_status=?, updated_by=? WHERE result_id=?',
    [CERTIFICATE_STATUSES.REVOKED, updaterId, id]
  );
  return getResultById(id);
};

const deleteResult = async (id) => {
  await getResultById(id);
  await query('DELETE FROM training_results WHERE result_id=?', [id]);
};

module.exports = {
  recordResult, getResults, getResultById, updateResult,
  issueCertificate, revokeCertificate, deleteResult,
};
