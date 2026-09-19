'use strict';

const express = require('express');
const auth    = require('../../middlewares/auth');
const ctrl    = require('../../controllers/expense.controller');

const router = express.Router();

// ── Expense items catalog ──────────────────────────────────────────────────────
router.route('/items')
  .post(auth('manageExpenses'), ctrl.createExpenseItem)
  .get(auth('viewExpenses'),    ctrl.getExpenseItems);

router.route('/items/:itemId')
  .get(auth('viewExpenses'),     ctrl.getExpenseItem)
  .patch(auth('manageExpenses'), ctrl.updateExpenseItem)
  .delete(auth('manageExpenses'),ctrl.deleteExpenseItem);

// ── Expenses ────────────────────────────────────────────────────────────────────
router.route('/')
  .post(auth('manageExpenses'), ctrl.createExpense)
  .get(auth('viewExpenses'),    ctrl.getExpenses);

router.route('/:expenseId')
  .get(auth('viewExpenses'),     ctrl.getExpense)
  .patch(auth('manageExpenses'), ctrl.updateExpense)
  .delete(auth('manageExpenses'),ctrl.deleteExpense);

module.exports = router;
