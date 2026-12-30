'use strict';

const express = require('express');
const path    = require('path');
const auth    = require('../../middlewares/auth');
const secureUpload = require('../../middlewares/secureUpload');
const { fileDownloadLimiter } = require('../../middlewares/rateLimiter');
const ctrl    = require('../../controllers/invoice.controller');

const router = express.Router();

// Payment evidence/receipt uploads — PDF or image only, content checked
// (not just the extension), random filenames. Stored under a folder that is
// NOT inside the public /uploads static mount (see app.js) — these are
// financial documents and must only ever be reachable through the
// auth()-gated /:invoiceId/payments/:paymentId/file route below, never by
// guessing a static URL.
const uploadDir      = path.join(process.cwd(), 'secure-uploads', 'invoices');
const uploadEvidence = secureUpload({ dir: uploadDir, prefix: 'evidence' });
const uploadReceipt  = secureUpload({ dir: uploadDir, prefix: 'receipt' });

// ── Operator config (training_system_admin only) ──────────────────────────────
router.route('/operator-config')
  .get(auth('manageSystemSettings'),   ctrl.getOperatorConfig)
  .patch(auth('manageSystemSettings'), ctrl.updateOperatorConfig);

// Signature/stamp image for the print view — anyone who can see an invoice can see what gets printed on it.
router.get('/signature', auth('viewInvoices'), ctrl.getSignatureImage);

// ── Invoice items catalog ──────────────────────────────────────────────────────
router.route('/items')
  .post(auth('manageInvoices'), ctrl.createInvoiceItem)
  .get(auth('viewInvoices'),    ctrl.getInvoiceItems);

router.route('/items/:itemId')
  .get(auth('viewInvoices'),     ctrl.getInvoiceItem)
  .patch(auth('manageInvoices'), ctrl.updateInvoiceItem)
  .delete(auth('manageInvoices'),ctrl.deleteInvoiceItem);

// ── Invoices ────────────────────────────────────────────────────────────────────
router.route('/')
  .post(auth('manageInvoices'), ctrl.createInvoice)
  .get(auth('viewInvoices'),    ctrl.getInvoices);

router.route('/:invoiceId')
  .get(auth('viewInvoices'),    ctrl.getInvoice)
  .patch(auth('manageInvoices'),ctrl.updateInvoice);

router.post('/:invoiceId/approve', auth('manageInvoices'), ctrl.approveInvoice);
router.post('/:invoiceId/cancel',  auth('manageInvoices'), ctrl.cancelInvoice);
router.get('/:invoiceId/print',    auth('viewInvoices'),   ctrl.getInvoicePrintData);

// ── GePG Middleware (request/check a control number) ──────────────────────────
router.post('/:invoiceId/request-control-number', auth('manageInvoices'), ctrl.requestControlNumber);
router.post('/:invoiceId/check-control-number',   auth('manageInvoices'), ctrl.checkControlNumber);

// Signed events from the Middleware — not a logged-in user, trusted only by
// its signature (see ctrl.gepgEvents / app.js's rawBody capture for this path).
router.post('/gepg/events', ctrl.gepgEvents);

// ── Billing actions (finance_officer) ────────────────────────────────────────────
router.post('/:invoiceId/mark-paid', auth('managePayments'), ctrl.markAsPaid);

// finance_officer: upload proof of payment (bank slip, transfer confirmation)
router.post('/:invoiceId/evidence',
  auth('managePayments'),
  ...uploadEvidence.single('evidence'),
  ctrl.uploadEvidence);

// training_system_admin: issue the official payment receipt back to the customer
router.post('/:invoiceId/receipt',
  auth('managePayments'),
  ...uploadReceipt.single('receipt'),
  ctrl.uploadReceipt);

// Download one payment's evidence/receipt file. Same permission as viewing
// the invoice itself; rate-limited since the only thing standing between a
// valid account and someone else's financial document is this check.
router.get('/:invoiceId/payments/:paymentId/file',
  auth('viewInvoices'),
  fileDownloadLimiter,
  ctrl.downloadPaymentFile);

module.exports = router;
