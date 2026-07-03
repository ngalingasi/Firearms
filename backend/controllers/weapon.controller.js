const httpStatus = require('http-status');
const catchAsync = require('../utils/catchAsync');
const weaponModel = require('../models/weapon.model');

// ── Weapon types (lookup) ─────────────────────────────────────────────────────
const getWeaponTypes = catchAsync(async (req, res) => {
  res.json(await weaponModel.getWeaponTypes());
});

const createWeaponType = catchAsync(async (req, res) => {
  const type = await weaponModel.createWeaponType(req.body, req.user.user_id);
  res.status(httpStatus.CREATED).json(type);
});

const deleteWeaponType = catchAsync(async (req, res) => {
  await weaponModel.deleteWeaponType(req.params.weaponTypeId);
  res.status(httpStatus.NO_CONTENT).send();
});

// ── Weapons ────────────────────────────────────────────────────────────────────
const createWeapon = catchAsync(async (req, res) => {
  const weapon = await weaponModel.createWeapon(req.body, req.user.user_id);
  res.status(httpStatus.CREATED).json(weapon);
});

const getWeapons = catchAsync(async (req, res) => {
  res.json(await weaponModel.getWeapons(req.query));
});

const getWeapon = catchAsync(async (req, res) => {
  res.json(await weaponModel.getWeaponById(req.params.weaponId));
});

const updateWeapon = catchAsync(async (req, res) => {
  res.json(await weaponModel.updateWeapon(req.params.weaponId, req.body, req.user.user_id));
});

const deleteWeapon = catchAsync(async (req, res) => {
  await weaponModel.deleteWeapon(req.params.weaponId);
  res.status(httpStatus.NO_CONTENT).send();
});

module.exports = {
  getWeaponTypes, createWeaponType, deleteWeaponType,
  createWeapon, getWeapons, getWeapon, updateWeapon, deleteWeapon,
};
