const httpStatus = require('http-status');
const catchAsync = require('../utils/catchAsync');
const resultModel = require('../models/trainingResult.model');

const recordResult = catchAsync(async (req, res) => {
  const result = await resultModel.recordResult(req.body, req.user.user_id);
  res.status(httpStatus.CREATED).json(result);
});

const getResults = catchAsync(async (req, res) => {
  res.json(await resultModel.getResults(req.query));
});

const getResult = catchAsync(async (req, res) => {
  res.json(await resultModel.getResultById(req.params.resultId));
});

const updateResult = catchAsync(async (req, res) => {
  res.json(await resultModel.updateResult(req.params.resultId, req.body, req.user.user_id));
});

const issueCertificate = catchAsync(async (req, res) => {
  res.json(await resultModel.issueCertificate(req.params.resultId, req.body.certificate_number, req.user.user_id));
});

const revokeCertificate = catchAsync(async (req, res) => {
  res.json(await resultModel.revokeCertificate(req.params.resultId, req.user.user_id));
});

const deleteResult = catchAsync(async (req, res) => {
  await resultModel.deleteResult(req.params.resultId);
  res.status(httpStatus.NO_CONTENT).send();
});

module.exports = {
  recordResult, getResults, getResult, updateResult,
  issueCertificate, revokeCertificate, deleteResult,
};
