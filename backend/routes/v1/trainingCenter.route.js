const express  = require('express');
const Joi      = require('joi');
const validate = require('../../middlewares/validate');
const auth     = require('../../middlewares/auth');
const ctrl     = require('../../controllers/trainingCenter.controller');

const router = express.Router();

const createSchema = {
  body: Joi.object().keys({
    name:          Joi.string().required(),
    region_id:     Joi.number().integer().optional().allow(null),
    address:       Joi.string().optional().allow('', null),
    contact_phone: Joi.string().optional().allow('', null),
    contact_email: Joi.string().email().optional().allow('', null),
    capacity:      Joi.number().integer().min(0).optional().allow(null),
    status:        Joi.string().valid('active', 'inactive').optional(),
  }),
};

const updateSchema = {
  params: Joi.object().keys({ centerId: Joi.number().integer().required() }),
  body: createSchema.body.fork(['name'], s => s.optional()).min(1),
};

// IMPORTANT: /regions must be registered BEFORE /:centerId — otherwise
// Express would match "GET /training-centers/regions" against the
// single-segment /:centerId pattern (treating "regions" as the id), since
// that route would be registered first. Same class of bug caught earlier
// in syllabus.route.js's /topics ordering.
router.get('/regions', auth('getTrainingCenters'), ctrl.getRegions);

router.route('/')
  .post(auth('manageTrainingCenters'), validate(createSchema), ctrl.createTrainingCenter)
  .get(auth('getTrainingCenters'), ctrl.getTrainingCenters);

router.route('/:centerId')
  .get(auth('getTrainingCenters'), ctrl.getTrainingCenter)
  .patch(auth('manageTrainingCenters'), validate(updateSchema), ctrl.updateTrainingCenter)
  .delete(auth('manageTrainingCenters'), ctrl.deleteTrainingCenter);

module.exports = router;
