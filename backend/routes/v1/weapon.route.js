const express  = require('express');
const Joi      = require('joi');
const validate = require('../../middlewares/validate');
const auth     = require('../../middlewares/auth');
const ctrl     = require('../../controllers/weapon.controller');

const router = express.Router();

const typeSchema = {
  body: Joi.object().keys({
    name:        Joi.string().required(),
    description: Joi.string().optional().allow('', null),
  }),
};

const createSchema = {
  body: Joi.object().keys({
    name:            Joi.string().required(),
    weapon_type_id:  Joi.number().integer().optional().allow(null),
    customer_id:     Joi.number().integer().optional().allow(null),
    serial_number:   Joi.string().required(),
    cfr_car_number:  Joi.string().max(100).optional().allow('', null),
    manufacturer:    Joi.string().optional().allow('', null),
    status:          Joi.string().valid('available', 'under_maintenance', 'retired').optional(),
    notes:           Joi.string().optional().allow('', null),
  }),
};

const updateSchema = {
  params: Joi.object().keys({ weaponId: Joi.number().integer().required() }),
  body: createSchema.body.fork(['name', 'serial_number'], s => s.optional()).min(1),
};

// ── Weapon types ──────────────────────────────────────────────────────────────
router.route('/types')
  .get(auth('getWeapons'), ctrl.getWeaponTypes)
  .post(auth('manageWeapons'), validate(typeSchema), ctrl.createWeaponType);

router.delete('/types/:weaponTypeId', auth('manageWeapons'), ctrl.deleteWeaponType);

// ── Weapons ────────────────────────────────────────────────────────────────────
router.route('/')
  .post(auth('manageWeapons'), validate(createSchema), ctrl.createWeapon)
  .get(auth('getWeapons'), ctrl.getWeapons);

router.route('/:weaponId')
  .get(auth('getWeapons'), ctrl.getWeapon)
  .patch(auth('manageWeapons'), validate(updateSchema), ctrl.updateWeapon)
  .delete(auth('manageWeapons'), ctrl.deleteWeapon);

module.exports = router;
