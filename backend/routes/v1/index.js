const express = require('express');
const authRoute             = require('./auth.route');
const userRoute              = require('./user.route');
const invoiceRoute           = require('./invoice.route');
const expenseRoute           = require('./expense.route');
const dashboardRoute         = require('./dashboard.route');
const erpRoute                = require('./erp.route');
const customerRoute           = require('./customer.route');
const weaponRoute             = require('./weapon.route');
const syllabusRoute           = require('./syllabus.route');
const trainingCenterRoute     = require('./trainingCenter.route');
const instructorRoute         = require('./instructor.route');
const trainingModuleRoute     = require('./trainingModule.route');
const trainingScheduleRoute   = require('./trainingSchedule.route');
const trainingResultRoute     = require('./trainingResult.route');
const gfsCodeRoute            = require('./gfsCode.route');
const config = require('../../config/config');

const router = express.Router();

const defaultRoutes = [
  { path: '/auth',               route: authRoute },
  { path: '/users',              route: userRoute },
  { path: '/invoices',           route: invoiceRoute },
  { path: '/expenses',           route: expenseRoute },
  { path: '/dashboard',          route: dashboardRoute },
  { path: '/erp',                route: erpRoute },
  { path: '/customers',          route: customerRoute },
  { path: '/weapons',            route: weaponRoute },
  { path: '/syllabuses',         route: syllabusRoute },
  { path: '/training-centers',   route: trainingCenterRoute },
  { path: '/instructors',        route: instructorRoute },
  { path: '/training-modules',   route: trainingModuleRoute },
  { path: '/training-schedules', route: trainingScheduleRoute },
  { path: '/training-results',   route: trainingResultRoute },
  { path: '/gfs-codes',          route: gfsCodeRoute },
];

defaultRoutes.forEach(({ path, route }) => router.use(path, route));

if (config.env === 'development') {
  const docsRoute = require('./docs.route');
  router.use('/docs', docsRoute);
}

module.exports = router;
