const express  = require('express');
const Joi      = require('joi');
const validate = require('../../middlewares/validate');
const auth     = require('../../middlewares/auth');
const ctrl     = require('../../controllers/syllabus.controller');

const router = express.Router();

const createSyllabusSchema = {
  body: Joi.object().keys({
    title:       Joi.string().required(),
    description: Joi.string().optional().allow('', null),
    duration:    Joi.string().optional().allow('', null),
    objectives:  Joi.string().optional().allow('', null),
    status:      Joi.string().valid('draft', 'active', 'archived').optional(),
  }),
};

const updateSyllabusSchema = {
  params: Joi.object().keys({ syllabusId: Joi.number().integer().required() }),
  body: createSyllabusSchema.body.fork(['title'], s => s.optional()).min(1),
};

const createTopicSchema = {
  body: Joi.object().keys({
    syllabus_id:          Joi.number().integer().required(),
    name:                 Joi.string().required(),
    description:          Joi.string().optional().allow('', null),
    learning_objectives:  Joi.string().optional().allow('', null),
    estimated_duration:   Joi.string().optional().allow('', null),
    sequence_order:       Joi.number().integer().optional().allow(null),
  }),
};

const updateTopicSchema = {
  params: Joi.object().keys({ topicId: Joi.number().integer().required() }),
  body: Joi.object().keys({
    name:                 Joi.string().optional(),
    description:          Joi.string().optional().allow('', null),
    learning_objectives:  Joi.string().optional().allow('', null),
    estimated_duration:   Joi.string().optional().allow('', null),
    sequence_order:       Joi.number().integer().optional().allow(null),
  }).min(1),
};

// ── Topics ────────────────────────────────────────────────────────────────────
// IMPORTANT: these must be registered BEFORE the /:syllabusId routes below —
// otherwise Express would match "GET /syllabuses/topics" against the
// single-segment /:syllabusId pattern (treating "topics" as the id) since
// that route is registered first. /topics/:topicId (2 segments) wouldn't
// collide, but the bare /topics collection route would.
router.route('/topics')
  .post(auth('manageTopics'), validate(createTopicSchema), ctrl.createTopic)
  .get(auth('getTopics'), ctrl.getTopics); // ?syllabus_id=<id> to filter

router.route('/topics/:topicId')
  .get(auth('getTopics'), ctrl.getTopic)
  .patch(auth('manageTopics'), validate(updateTopicSchema), ctrl.updateTopic)
  .delete(auth('manageTopics'), ctrl.deleteTopic);

// ── Syllabuses ────────────────────────────────────────────────────────────────
router.route('/')
  .post(auth('manageSyllabuses'), validate(createSyllabusSchema), ctrl.createSyllabus)
  .get(auth('getSyllabuses'), ctrl.getSyllabuses);

router.route('/:syllabusId')
  .get(auth('getSyllabuses'), ctrl.getSyllabus)
  .patch(auth('manageSyllabuses'), validate(updateSyllabusSchema), ctrl.updateSyllabus)
  .delete(auth('manageSyllabuses'), ctrl.deleteSyllabus);

module.exports = router;
