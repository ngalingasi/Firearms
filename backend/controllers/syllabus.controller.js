const httpStatus = require('http-status');
const catchAsync = require('../utils/catchAsync');
const syllabusModel = require('../models/syllabus.model');

// ── Syllabuses ────────────────────────────────────────────────────────────────
const createSyllabus = catchAsync(async (req, res) => {
  const syllabus = await syllabusModel.createSyllabus(req.body, req.user.user_id);
  res.status(httpStatus.CREATED).json(syllabus);
});

const getSyllabuses = catchAsync(async (req, res) => {
  res.json(await syllabusModel.getSyllabuses(req.query));
});

const getSyllabus = catchAsync(async (req, res) => {
  res.json(await syllabusModel.getSyllabusById(req.params.syllabusId));
});

const updateSyllabus = catchAsync(async (req, res) => {
  res.json(await syllabusModel.updateSyllabus(req.params.syllabusId, req.body, req.user.user_id));
});

const deleteSyllabus = catchAsync(async (req, res) => {
  await syllabusModel.deleteSyllabus(req.params.syllabusId);
  res.status(httpStatus.NO_CONTENT).send();
});

// ── Topics ────────────────────────────────────────────────────────────────────
const createTopic = catchAsync(async (req, res) => {
  const topic = await syllabusModel.createTopic(req.body, req.user.user_id);
  res.status(httpStatus.CREATED).json(topic);
});

const getTopics = catchAsync(async (req, res) => {
  res.json(await syllabusModel.getTopics(req.query));
});

const getTopic = catchAsync(async (req, res) => {
  res.json(await syllabusModel.getTopicById(req.params.topicId));
});

const updateTopic = catchAsync(async (req, res) => {
  res.json(await syllabusModel.updateTopic(req.params.topicId, req.body, req.user.user_id));
});

const deleteTopic = catchAsync(async (req, res) => {
  await syllabusModel.deleteTopic(req.params.topicId);
  res.status(httpStatus.NO_CONTENT).send();
});

module.exports = {
  createSyllabus, getSyllabuses, getSyllabus, updateSyllabus, deleteSyllabus,
  createTopic, getTopics, getTopic, updateTopic, deleteTopic,
};
