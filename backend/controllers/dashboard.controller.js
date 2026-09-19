'use strict';

const catchAsync      = require('../utils/catchAsync');
const dashboardModel  = require('../models/dashboard.model');

const FINANCE_ROLES = ['training_system_admin', 'finance_officer', 'management_reporting'];

const getDashboard = catchAsync(async (req, res) => {
  const canSeeFinance = FINANCE_ROLES.includes(req.user?.role);

  const [overview, upcoming_schedules, results, finance] = await Promise.all([
    dashboardModel.getOverview(),
    dashboardModel.getUpcomingSchedules(),
    dashboardModel.getResultsSummary(),
    canSeeFinance ? dashboardModel.getFinancialSummary() : Promise.resolve(null),
  ]);

  res.json({ overview, upcoming_schedules, results, finance });
});

module.exports = { getDashboard };
