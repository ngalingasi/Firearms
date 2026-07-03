const express  = require('express');
const Joi      = require('joi');
const validate = require('../../middlewares/validate');
const auth     = require('../../middlewares/auth');
const ctrl     = require('../../controllers/customer.controller');

const router = express.Router();

const createSchema = {
  body: Joi.object().keys({
    customer_type: Joi.string().valid('individual', 'company').optional(),
    full_name:     Joi.string().optional().allow('', null),
    company_name:  Joi.string().optional().allow('', null),
    contact_phone: Joi.string().optional().allow('', null),
    contact_email: Joi.string().email().optional().allow('', null),
    address:       Joi.string().optional().allow('', null),
    id_type:       Joi.string().optional().allow('', null),
    id_number:     Joi.string().optional().allow('', null),
    status:        Joi.string().valid('active', 'inactive').optional(),
    notes:         Joi.string().optional().allow('', null),
  }),
};

const updateSchema = {
  params: Joi.object().keys({ customerId: Joi.number().integer().required() }),
  body: createSchema.body.min(1),
};

router.route('/')
  .post(auth('manageCustomers'), validate(createSchema), ctrl.createCustomer)
  .get(auth('getCustomers'), ctrl.getCustomers);

router.route('/:customerId')
  .get(auth('getCustomers'), ctrl.getCustomer)
  .patch(auth('manageCustomers'), validate(updateSchema), ctrl.updateCustomer)
  .delete(auth('manageCustomers'), ctrl.deleteCustomer);

module.exports = router;
