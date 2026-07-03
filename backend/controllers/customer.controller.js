const httpStatus  = require('http-status');
const catchAsync  = require('../utils/catchAsync');
const customerModel = require('../models/customer.model');

const createCustomer = catchAsync(async (req, res) => {
  const customer = await customerModel.createCustomer(req.body, req.user.user_id);
  res.status(httpStatus.CREATED).json(customer);
});

const getCustomers = catchAsync(async (req, res) => {
  res.json(await customerModel.getCustomers(req.query));
});

const getCustomer = catchAsync(async (req, res) => {
  res.json(await customerModel.getCustomerById(req.params.customerId));
});

const updateCustomer = catchAsync(async (req, res) => {
  res.json(await customerModel.updateCustomer(req.params.customerId, req.body, req.user.user_id));
});

const deleteCustomer = catchAsync(async (req, res) => {
  await customerModel.deleteCustomer(req.params.customerId);
  res.status(httpStatus.NO_CONTENT).send();
});

module.exports = { createCustomer, getCustomers, getCustomer, updateCustomer, deleteCustomer };
