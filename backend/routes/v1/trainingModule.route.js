const express  = require('express');
const Joi      = require('joi');
const validate = require('../../middlewares/validate');
const auth     = require('../../middlewares/auth');
const ctrl     = require('../../controllers/trainingModule.controller');

const router = express.Router();

const createSchema = {
  body: Joi.object().keys({
    code:            Joi.string().max(50).optional().allow('', null),
    name:            Joi.string().required(),
    description:     Joi.string().optional().allow('', null),
    mask_weight:     Joi.number().optional().allow(null),
    weapon_type_id:  Joi.number().integer().optional().allow(null),
    syllabus_id:     Joi.number().integer().optional().allow(null),
    topic_id:        Joi.number().integer().optional().allow(null),
    is_active:       Joi.boolean().optional(),
  }),
};

const updateSchema = {
  params: Joi.object().keys({ moduleId: Joi.number().integer().required() }),
  body: createSchema.body.fork(['name'], s => s.optional()).min(1),
};

const activeSchema = {
  params: Joi.object().keys({ moduleId: Joi.number().integer().required() }),
  body: Joi.object().keys({ is_active: Joi.boolean().required() }),
};

router.route('/')
  .post(auth('manageTrainingModules'), validate(createSchema), ctrl.createTrainingModule)
  .get(auth('getTrainingModules'), ctrl.getTrainingModules);

router.route('/:moduleId')
  .get(auth('getTrainingModules'), ctrl.getTrainingModule)
  .patch(auth('manageTrainingModules'), validate(updateSchema), ctrl.updateTrainingModule)
  .delete(auth('manageTrainingModules'), ctrl.deleteTrainingModule);

// Explicit activate/deactivate helper per requirement #4 (module toggle)
router.patch('/:moduleId/active', auth('manageTrainingModules'), validate(activeSchema), ctrl.setModuleActive);

module.exports = router;
