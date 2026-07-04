const express  = require('express');
const Joi      = require('joi');
const validate = require('../../middlewares/validate');
const auth     = require('../../middlewares/auth');
const ctrl     = require('../../controllers/trainingSchedule.controller');

const router = express.Router();

const createSchema = {
  body: Joi.object().keys({
    module_id:      Joi.number().integer().required(),
    center_id:      Joi.number().integer().optional().allow(null),
    instructor_id:  Joi.number().integer().optional().allow(null),
    start_date:     Joi.date().required(),
    end_date:       Joi.date().optional().allow(null),
    capacity:       Joi.number().integer().min(0).optional().allow(null),
    status:         Joi.string().valid('scheduled', 'ongoing', 'completed', 'cancelled').optional(),
    notes:          Joi.string().optional().allow('', null),
  }),
};

const updateSchema = {
  params: Joi.object().keys({ scheduleId: Joi.number().integer().required() }),
  body: createSchema.body.fork(['module_id', 'start_date'], s => s.optional()).min(1),
};

const enrollSchema = {
  params: Joi.object().keys({ scheduleId: Joi.number().integer().required() }),
  body: Joi.object().keys({ customer_id: Joi.number().integer().required() }),
};

const participantStatusSchema = {
  params: Joi.object().keys({ participantId: Joi.number().integer().required() }),
  body: Joi.object().keys({
    enrollment_status: Joi.string().valid('enrolled', 'attended', 'no_show', 'withdrawn').required(),
  }),
};

const addAttendeeSchema = {
  params: Joi.object().keys({ participantId: Joi.number().integer().required() }),
  body: Joi.object().keys({
    full_name: Joi.string().required(),
    mobile:    Joi.string().optional().allow('', null),
  }),
};

// IMPORTANT: nested/specific routes registered before the generic
// /:scheduleId routes below — same ordering rule as syllabus.route.js's
// /topics and trainingCenter.route.js's /regions. Not strictly required
// here since these are distinguishable by segment position/count, but kept
// consistent with the rest of the codebase.
router.route('/:scheduleId/participants')
  .post(auth('manageTrainingSchedules'), validate(enrollSchema), ctrl.enrollParticipant)
  .get(auth('getTrainingSchedules'), ctrl.getParticipants);

router.route('/participants/:participantId')
  .patch(auth('manageTrainingSchedules'), validate(participantStatusSchema), ctrl.updateParticipantStatus)
  .delete(auth('manageTrainingSchedules'), ctrl.removeParticipant);

// Attendees — the named individuals attending on behalf of a company
// enrollment (see training_participant_attendees).
router.route('/participants/:participantId/attendees')
  .post(auth('manageTrainingSchedules'), validate(addAttendeeSchema), ctrl.addAttendee)
  .get(auth('getTrainingSchedules'), ctrl.getAttendees);

router.delete('/attendees/:attendeeId', auth('manageTrainingSchedules'), ctrl.removeAttendee);

router.route('/')
  .post(auth('manageTrainingSchedules'), validate(createSchema), ctrl.createTrainingSchedule)
  .get(auth('getTrainingSchedules'), ctrl.getTrainingSchedules);

router.route('/:scheduleId')
  .get(auth('getTrainingSchedules'), ctrl.getTrainingSchedule)
  .patch(auth('manageTrainingSchedules'), validate(updateSchema), ctrl.updateTrainingSchedule)
  .delete(auth('manageTrainingSchedules'), ctrl.deleteTrainingSchedule);

module.exports = router;
