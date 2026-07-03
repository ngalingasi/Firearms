const httpStatus = require('http-status');
const catchAsync = require('../utils/catchAsync');
const instructorModel = require('../models/instructor.model');

const createInstructor = catchAsync(async (req, res) => {
  const instructor = await instructorModel.createInstructor(req.body, req.user.user_id);
  res.status(httpStatus.CREATED).json(instructor);
});

const getInstructors = catchAsync(async (req, res) => {
  res.json(await instructorModel.getInstructors(req.query));
});

const getInstructor = catchAsync(async (req, res) => {
  res.json(await instructorModel.getInstructorById(req.params.instructorId));
});

const updateInstructor = catchAsync(async (req, res) => {
  res.json(await instructorModel.updateInstructor(req.params.instructorId, req.body, req.user.user_id));
});

const deleteInstructor = catchAsync(async (req, res) => {
  await instructorModel.deleteInstructor(req.params.instructorId);
  res.status(httpStatus.NO_CONTENT).send();
});

module.exports = {
  createInstructor, getInstructors, getInstructor, updateInstructor, deleteInstructor,
};
