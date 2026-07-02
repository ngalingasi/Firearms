const express = require('express');
const authRoute    = require('./auth.route');
const userRoute     = require('./user.route');
const invoiceRoute  = require('./invoice.route');
const erpRoute      = require('./erp.route');
const config = require('../../config/config');

const router = express.Router();

// NOTE: firearms-domain routes (customers, syllabuses, topics, weapons,
// training-centers, training-modules, instructors, training-schedules,
// training-results) are not wired up yet — models exist in ../../models
// but controllers/routes for them are the next phase of work.
const defaultRoutes = [
  { path: '/auth',     route: authRoute },
  { path: '/users',    route: userRoute },
  { path: '/invoices', route: invoiceRoute },
  { path: '/erp',      route: erpRoute },
];

defaultRoutes.forEach(({ path, route }) => router.use(path, route));

if (config.env === 'development') {
  const docsRoute = require('./docs.route');
  router.use('/docs', docsRoute);
}

module.exports = router;
