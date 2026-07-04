const express  = require('express');
const Joi      = require('joi');
const validate = require('../../middlewares/validate');
const auth     = require('../../middlewares/auth');
const ctrl     = require('../../controllers/trainingResult.controller');

const router = express.Router();

const createSchema = {
  body: Joi.object().keys({
    participant_id:      Joi.number().integer().required(),
    attendee_id:          Joi.number().integer().optional().allow(null),
    schedule_id:          Joi.number().integer().required(),
    module_id:            Joi.number().integer().required(),
    score:                Joi.number().optional().allow(null),
    grade:                Joi.string().max(10).optional().allow('', null),
    pass_status:          Joi.string().valid('pass', 'fail').optional().allow(null),
    instructor_remarks:   Joi.string().optional().allow('', null),
  }),
};

const updateSchema = {
  params: Joi.object().keys({ resultId: Joi.number().integer().required() }),
  body: Joi.object().keys({
    score:                Joi.number().optional().allow(null),
    grade:                Joi.string().max(10).optional().allow('', null),
    pass_status:          Joi.string().valid('pass', 'fail').optional().allow(null),
    instructor_remarks:   Joi.string().optional().allow('', null),
  }).min(1),
};

const issueCertSchema = {
  params: Joi.object().keys({ resultId: Joi.number().integer().required() }),
  body: Joi.object().keys({
    certificate_number: Joi.string().required(),
  }),
};

router.route('/')
  .post(auth('manageTrainingResults'), validate(createSchema), ctrl.recordResult)
  .get(auth('getTrainingResults'), ctrl.getResults);

router.route('/:resultId')
  .get(auth('getTrainingResults'), ctrl.getResult)
  .patch(auth('manageTrainingResults'), validate(updateSchema), ctrl.updateResult)
  .delete(auth('manageTrainingResults'), ctrl.deleteResult);

router.post('/:resultId/issue-certificate', auth('issueCertificates'), validate(issueCertSchema), ctrl.issueCertificate);
router.post('/:resultId/revoke-certificate', auth('issueCertificates'), ctrl.revokeCertificate);

module.exports = router;
