const httpStatus = require('http-status');
const { query, transaction, connQuery } = require('../config/database');
const ApiError = require('../utils/ApiError');
const { buildPagination } = require('../utils/paginate');
const {
  TRAINING_SCHEDULE_STATUSES,
  TRAINING_SCHEDULE_STATUS_TRANSITIONS,
  ENROLLMENT_STATUSES,
} = require('../config/statuses');

// ─────────────────────────── Schedules ───────────────────────────

const SELECT_COLS = `
  sc.*,
  m.name AS module_name,
  tc.name AS center_name,
  i.full_name AS instructor_name,
  (SELECT COUNT(*) FROM training_participants p
     WHERE p.schedule_id = sc.schedule_id
       AND p.enrollment_status IN ('enrolled','attended')) AS enrolled_count`;

const FROM_JOINS = `
  FROM training_schedules sc
  LEFT JOIN training_modules m  ON m.module_id   = sc.module_id
  LEFT JOIN training_centers tc ON tc.center_id  = sc.center_id
  LEFT JOIN instructors      i  ON i.instructor_id = sc.instructor_id`;

const createTrainingSchedule = async (body, creatorId) => {
  const {
    module_id, center_id = null, instructor_id = null, start_date,
    end_date = null, capacity = null, status = TRAINING_SCHEDULE_STATUSES.SCHEDULED,
    notes = null,
  } = body;
  if (!module_id)   throw new ApiError(httpStatus.BAD_REQUEST, 'module_id is required');
  if (!start_date)  throw new ApiError(httpStatus.BAD_REQUEST, 'start_date is required');

  const r = await query(
    `INSERT INTO training_schedules
       (module_id, center_id, instructor_id, start_date, end_date, capacity, status, notes, created_by)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [module_id, center_id, instructor_id, start_date, end_date, capacity, status, notes, creatorId]
  );
  return getTrainingScheduleById(r.insertId);
};

const getTrainingSchedules = async ({ page, limit, module_id, center_id, instructor_id, status, from, to }) => {
  const { limit: l, offset, paginate } = buildPagination(page, limit);
  let where = '1=1'; const params = [];
  if (module_id)     { where += ' AND sc.module_id=?';     params.push(module_id); }
  if (center_id)     { where += ' AND sc.center_id=?';     params.push(center_id); }
  if (instructor_id) { where += ' AND sc.instructor_id=?'; params.push(instructor_id); }
  if (status)        { where += ' AND sc.status=?';        params.push(status); }
  if (from)           { where += ' AND sc.start_date>=?';   params.push(from); }
  if (to)             { where += ' AND sc.start_date<=?';   params.push(to); }

  const [{ total }] = await query(`SELECT COUNT(*) AS total ${FROM_JOINS} WHERE ${where}`, params);
  const rows = await query(
    `SELECT ${SELECT_COLS} ${FROM_JOINS} WHERE ${where} ORDER BY sc.start_date DESC LIMIT ? OFFSET ?`,
    [...params, l, offset]
  );
  return paginate(rows, total);
};

const getTrainingScheduleById = async (id) => {
  const [row] = await query(`SELECT ${SELECT_COLS} ${FROM_JOINS} WHERE sc.schedule_id=?`, [id]);
  if (!row) throw new ApiError(httpStatus.NOT_FOUND, 'Training schedule not found');
  return row;
};

const updateTrainingSchedule = async (id, body, updaterId) => {
  const existing = await getTrainingScheduleById(id);
  const { module_id, center_id, instructor_id, start_date, end_date, capacity, status, notes } = body;

  if (status && status !== existing.status) {
    const allowed = TRAINING_SCHEDULE_STATUS_TRANSITIONS[existing.status] || [];
    if (!allowed.includes(status)) {
      throw new ApiError(httpStatus.BAD_REQUEST, `Cannot transition schedule from ${existing.status} to ${status}`);
    }
  }

  const fields = []; const params = [];
  const set = (col, val) => { if (val !== undefined) { fields.push(`${col}=?`); params.push(val); } };
  set('module_id', module_id); set('center_id', center_id); set('instructor_id', instructor_id);
  set('start_date', start_date); set('end_date', end_date); set('capacity', capacity);
  set('status', status); set('notes', notes);
  fields.push('updated_by=?'); params.push(updaterId);

  if (fields.length) {
    params.push(id);
    await query(`UPDATE training_schedules SET ${fields.join(', ')} WHERE schedule_id=?`, params);
  }
  return getTrainingScheduleById(id);
};

const deleteTrainingSchedule = async (id) => {
  await getTrainingScheduleById(id);
  await query('DELETE FROM training_schedules WHERE schedule_id=?', [id]);
};

// ─────────────────────────── Participants (enrollment) ───────────────────────────

const PARTICIPANT_SELECT = `
  p.*,
  c.customer_type AS customer_type,
  c.full_name AS customer_full_name,
  c.company_name AS customer_company_name`;

const PARTICIPANT_JOINS = `
  FROM training_participants p
  LEFT JOIN customers c ON c.customer_id = p.customer_id`;

// Statuses that occupy a seat in a schedule (mirrors enrolled_count).
const ACTIVE_ENROLLMENT_STATUSES = [ENROLLMENT_STATUSES.ENROLLED, ENROLLMENT_STATUSES.ATTENDED];

// Must be called inside a transaction that already holds a FOR UPDATE lock on
// the schedule row, so concurrent enroll/re-activate calls are serialized.
const assertCapacityAvailable = async (conn, schedule) => {
  if (!schedule.capacity) return;
  const [{ activeCount }] = await connQuery(
    conn,
    `SELECT COUNT(*) AS activeCount FROM training_participants
     WHERE schedule_id=? AND enrollment_status IN ('enrolled','attended')`,
    [schedule.schedule_id]
  );
  if (activeCount >= schedule.capacity) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Training schedule is at full capacity');
  }
};

const enrollParticipant = async (scheduleId, customerId, creatorId) =>
  transaction(async (conn) => {
    const [schedule] = await connQuery(conn, 'SELECT * FROM training_schedules WHERE schedule_id=? FOR UPDATE', [scheduleId]);
    if (!schedule) throw new ApiError(httpStatus.NOT_FOUND, 'Training schedule not found');

    await assertCapacityAvailable(conn, schedule);

    const dup = await connQuery(
      conn, 'SELECT participant_id FROM training_participants WHERE schedule_id=? AND customer_id=?',
      [scheduleId, customerId]
    );
    if (dup.length) throw new ApiError(httpStatus.BAD_REQUEST, 'Customer is already enrolled in this schedule');

    const r = await connQuery(
      conn,
      `INSERT INTO training_participants (schedule_id, customer_id, enrollment_status, created_by)
       VALUES (?,?,?,?)`,
      [scheduleId, customerId, ENROLLMENT_STATUSES.ENROLLED, creatorId]
    );
    const [row] = await connQuery(conn, `SELECT ${PARTICIPANT_SELECT} ${PARTICIPANT_JOINS} WHERE p.participant_id=?`, [r.insertId]);
    return row;
  });

const getParticipants = async (scheduleId) =>
  query(`SELECT ${PARTICIPANT_SELECT} ${PARTICIPANT_JOINS} WHERE p.schedule_id=? ORDER BY p.created_at`, [scheduleId]);

const getParticipantById = async (participantId) => {
  const [row] = await query(`SELECT ${PARTICIPANT_SELECT} ${PARTICIPANT_JOINS} WHERE p.participant_id=?`, [participantId]);
  if (!row) throw new ApiError(httpStatus.NOT_FOUND, 'Participant not found');
  return row;
};

const updateParticipantStatus = async (participantId, enrollmentStatus) => {
  if (!Object.values(ENROLLMENT_STATUSES).includes(enrollmentStatus)) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid enrollment_status');
  }
  await transaction(async (conn) => {
    const [participant] = await connQuery(
      conn, 'SELECT participant_id, schedule_id, enrollment_status FROM training_participants WHERE participant_id=?',
      [participantId]
    );
    if (!participant) throw new ApiError(httpStatus.NOT_FOUND, 'Participant not found');

    // Moving from a non-seat-holding status (no_show/withdrawn) back to an
    // active one takes a seat, so capacity must be re-checked under lock.
    const wasActive = ACTIVE_ENROLLMENT_STATUSES.includes(participant.enrollment_status);
    const becomesActive = ACTIVE_ENROLLMENT_STATUSES.includes(enrollmentStatus);
    if (becomesActive && !wasActive) {
      const [schedule] = await connQuery(
        conn, 'SELECT * FROM training_schedules WHERE schedule_id=? FOR UPDATE', [participant.schedule_id]
      );
      await assertCapacityAvailable(conn, schedule);
    }

    await connQuery(
      conn, 'UPDATE training_participants SET enrollment_status=? WHERE participant_id=?',
      [enrollmentStatus, participantId]
    );
  });
  return getParticipantById(participantId);
};

const removeParticipant = async (participantId) => {
  await getParticipantById(participantId);
  await query('DELETE FROM training_participants WHERE participant_id=?', [participantId]);
};

// ─────────────────────────── Attendees (company enrollments) ───────────────────────────
// When a company customer enrolls, these are the actual named individuals
// attending on the company's behalf. Not used for individual enrollments,
// though nothing at the DB level prevents it.

const addAttendee = async (participantId, { full_name, mobile = null }) => {
  await getParticipantById(participantId); // validates existence
  if (!full_name) throw new ApiError(httpStatus.BAD_REQUEST, 'full_name is required');

  const r = await query(
    'INSERT INTO training_participant_attendees (participant_id, full_name, mobile) VALUES (?,?,?)',
    [participantId, full_name, mobile]
  );
  const [row] = await query('SELECT * FROM training_participant_attendees WHERE attendee_id=?', [r.insertId]);
  return row;
};

const getAttendees = async (participantId) =>
  query('SELECT * FROM training_participant_attendees WHERE participant_id=? ORDER BY attendee_id', [participantId]);

const removeAttendee = async (attendeeId) => {
  const [row] = await query('SELECT * FROM training_participant_attendees WHERE attendee_id=?', [attendeeId]);
  if (!row) throw new ApiError(httpStatus.NOT_FOUND, 'Attendee not found');
  await query('DELETE FROM training_participant_attendees WHERE attendee_id=?', [attendeeId]);
};

module.exports = {
  createTrainingSchedule, getTrainingSchedules, getTrainingScheduleById,
  updateTrainingSchedule, deleteTrainingSchedule,
  enrollParticipant, getParticipants, getParticipantById,
  updateParticipantStatus, removeParticipant,
  addAttendee, getAttendees, removeAttendee,
};
