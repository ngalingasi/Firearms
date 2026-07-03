const httpStatus = require('http-status');
const catchAsync = require('../utils/catchAsync');
const moduleModel = require('../models/trainingModule.model');

const createTrainingModule = catchAsync(async (req, res) => {
  const trainingModule = await moduleModel.createTrainingModule(req.body, req.user.user_id);
  res.status(httpStatus.CREATED).json(trainingModule);
});

const getTrainingModules = catchAsync(async (req, res) => {
  res.json(await moduleModel.getTrainingModules(req.query));
});

const getTrainingModule = catchAsync(async (req, res) => {
  res.json(await moduleModel.getTrainingModuleById(req.params.moduleId));
});

const updateTrainingModule = catchAsync(async (req, res) => {
  res.json(await moduleModel.updateTrainingModule(req.params.moduleId, req.body, req.user.user_id));
});

const setModuleActive = catchAsync(async (req, res) => {
  res.json(await moduleModel.setModuleActive(req.params.moduleId, req.body.is_active, req.user.user_id));
});

const deleteTrainingModule = catchAsync(async (req, res) => {
  await moduleModel.deleteTrainingModule(req.params.moduleId);
  res.status(httpStatus.NO_CONTENT).send();
});

module.exports = {
  createTrainingModule, getTrainingModules, getTrainingModule,
  updateTrainingModule, setModuleActive, deleteTrainingModule,
};
