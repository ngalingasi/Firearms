const express  = require('express');
const Joi      = require('joi');
const validate = require('../../middlewares/validate');
const auth     = require('../../middlewares/auth');
const ctrl     = require('../../controllers/instructor.controller');

const router = express.Router();

const createSchema = {
  body: Joi.object().keys({
    user_id:        Joi.number().integer().optional().allow(null),
    center_id:      Joi.number().integer().optional().allow(null),
    full_name:      Joi.string().required(),
    contact_phone:  Joi.string().optional().allow('', null),
    contact_email:  Joi.string().email().optional().allow('', null),
    certification:  Joi.string().optional().allow('', null),
    status:         Joi.string().valid('active', 'inactive').optional(),
  }),
};

const updateSchema = {
  params: Joi.object().keys({ instructorId: Joi.number().integer().required() }),
  body: createSchema.body.fork(['full_name'], s => s.optional()).min(1),
};

router.route('/')
  .post(auth('manageInstructors'), validate(createSchema), ctrl.createInstructor)
  .get(auth('getInstructors'), ctrl.getInstructors);

router.route('/:instructorId')
  .get(auth('getInstructors'), ctrl.getInstructor)
  .patch(auth('manageInstructors'), validate(updateSchema), ctrl.updateInstructor)
  .delete(auth('manageInstructors'), ctrl.deleteInstructor);

module.exports = router;
