const httpStatus = require('http-status');
const catchAsync = require('../utils/catchAsync');
const scheduleModel = require('../models/trainingSchedule.model');

// ── Schedules ─────────────────────────────────────────────────────────────────
const createTrainingSchedule = catchAsync(async (req, res) => {
  const schedule = await scheduleModel.createTrainingSchedule(req.body, req.user.user_id);
  res.status(httpStatus.CREATED).json(schedule);
});

const getTrainingSchedules = catchAsync(async (req, res) => {
  res.json(await scheduleModel.getTrainingSchedules(req.query));
});

const getTrainingSchedule = catchAsync(async (req, res) => {
  res.json(await scheduleModel.getTrainingScheduleById(req.params.scheduleId));
});

const updateTrainingSchedule = catchAsync(async (req, res) => {
  res.json(await scheduleModel.updateTrainingSchedule(req.params.scheduleId, req.body, req.user.user_id));
});

const deleteTrainingSchedule = catchAsync(async (req, res) => {
  await scheduleModel.deleteTrainingSchedule(req.params.scheduleId);
  res.status(httpStatus.NO_CONTENT).send();
});

// ── Participants ─────────────────────────────────────────────────────────────
const enrollParticipant = catchAsync(async (req, res) => {
  const participant = await scheduleModel.enrollParticipant(
    req.params.scheduleId, req.body.customer_id, req.user.user_id
  );
  res.status(httpStatus.CREATED).json(participant);
});

const getParticipants = catchAsync(async (req, res) => {
  res.json(await scheduleModel.getParticipants(req.params.scheduleId));
});

const updateParticipantStatus = catchAsync(async (req, res) => {
  res.json(await scheduleModel.updateParticipantStatus(req.params.participantId, req.body.enrollment_status));
});

const removeParticipant = catchAsync(async (req, res) => {
  await scheduleModel.removeParticipant(req.params.participantId);
  res.status(httpStatus.NO_CONTENT).send();
});

// ── Attendees (company enrollments) ─────────────────────────────────────────
const addAttendee = catchAsync(async (req, res) => {
  const attendee = await scheduleModel.addAttendee(req.params.participantId, req.body);
  res.status(httpStatus.CREATED).json(attendee);
});

const getAttendees = catchAsync(async (req, res) => {
  res.json(await scheduleModel.getAttendees(req.params.participantId));
});

const removeAttendee = catchAsync(async (req, res) => {
  await scheduleModel.removeAttendee(req.params.attendeeId);
  res.status(httpStatus.NO_CONTENT).send();
});

module.exports = {
  createTrainingSchedule, getTrainingSchedules, getTrainingSchedule,
  updateTrainingSchedule, deleteTrainingSchedule,
  enrollParticipant, getParticipants, updateParticipantStatus, removeParticipant,
  addAttendee, getAttendees, removeAttendee,
};
