'use strict';

const express = require('express');
const multer  = require('multer');
const path    = require('path');
const auth    = require('../../middlewares/auth');
const ctrl    = require('../../controllers/invoice.controller');

const router = express.Router();

// Multer for payment evidence/receipt uploads — reuse existing uploads folder
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(process.cwd(), 'uploads')),
  filename:    (req, file, cb) => {
    const ts     = Date.now();
    const ext    = path.extname(file.originalname);
    const prefix = req.path.endsWith('/receipt') ? 'receipt' : 'evidence';
    cb(null, `${prefix}_${ts}${ext}`);
  },
});
const upload = multer({
  storage,
  limits:    { fileSize: 10 * 1024 * 1024 },  // 10MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.jpg', '.jpeg', '.png'];
    if (allowed.includes(path.extname(file.originalname).toLowerCase())) cb(null, true);
    else cb(new Error('Only PDF and image files are allowed'));
  },
});

// ── Operator config (training_system_admin only) ──────────────────────────────
router.route('/operator-config')
  .get(auth('manageSystemSettings'),   ctrl.getOperatorConfig)
  .patch(auth('manageSystemSettings'), ctrl.updateOperatorConfig);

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

// ── Billing actions (finance_officer) ────────────────────────────────────────────
router.post('/:invoiceId/mark-paid', auth('managePayments'), ctrl.markAsPaid);

// finance_officer: upload proof of payment (bank slip, transfer confirmation)
router.post('/:invoiceId/evidence',
  auth('managePayments'),
  upload.single('evidence'),
  ctrl.uploadEvidence);

// training_system_admin: issue the official payment receipt back to the customer
router.post('/:invoiceId/receipt',
  auth('managePayments'),
  upload.single('receipt'),
  ctrl.uploadReceipt);

module.exports = router;
