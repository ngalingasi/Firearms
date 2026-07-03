const httpStatus = require('http-status');
const catchAsync = require('../utils/catchAsync');
const centerModel = require('../models/trainingCenter.model');

const getRegions = catchAsync(async (req, res) => {
  res.json(await centerModel.getRegions());
});

const createTrainingCenter = catchAsync(async (req, res) => {
  const center = await centerModel.createTrainingCenter(req.body, req.user.user_id);
  res.status(httpStatus.CREATED).json(center);
});

const getTrainingCenters = catchAsync(async (req, res) => {
  res.json(await centerModel.getTrainingCenters(req.query));
});

const getTrainingCenter = catchAsync(async (req, res) => {
  res.json(await centerModel.getTrainingCenterById(req.params.centerId));
});

const updateTrainingCenter = catchAsync(async (req, res) => {
  res.json(await centerModel.updateTrainingCenter(req.params.centerId, req.body, req.user.user_id));
});

const deleteTrainingCenter = catchAsync(async (req, res) => {
  await centerModel.deleteTrainingCenter(req.params.centerId);
  res.status(httpStatus.NO_CONTENT).send();
});

module.exports = {
  getRegions,
  createTrainingCenter, getTrainingCenters, getTrainingCenter,
  updateTrainingCenter, deleteTrainingCenter,
};
