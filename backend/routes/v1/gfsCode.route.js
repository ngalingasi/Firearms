'use strict';

const express = require('express');
const router = express.Router();
const auth = require('../../middlewares/auth');
const ctrl = require('../../controllers/gfsCode.controller');

// Anyone who can manage invoices needs to read the list (to pick one on a
// line); only system admins add/retire codes.
router.route('/')
  .get(auth('manageInvoices'), ctrl.listGfsCodes)
  .post(auth('manageSystemSettings'), ctrl.createGfsCode);

router.patch('/:gfsId', auth('manageSystemSettings'), ctrl.updateGfsCode);

module.exports = router;
