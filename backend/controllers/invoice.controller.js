'use strict';

const fs           = require('fs');
const path         = require('path');
const httpStatus   = require('http-status');
const catchAsync   = require('../utils/catchAsync');
const ApiError     = require('../utils/ApiError');
const invoiceModel = require('../models/invoice.model');
const gepgInvoices = require('../services/gepgInvoiceService');
const logger       = require('../config/logger');

// The Executive Director's signature and stamp, printed on invoices. Kept
// OUTSIDE every public folder (backend/private, gitignored) and handed out
// only to signed-in users, so it cannot be downloaded and reused by anyone
// who guesses an address — same handling as CSMIS's Api/private.
const SIGNATURE_FILE = path.join(__dirname, '..', 'private', 'executive-signature.png');
const getSignatureImage = (req, res) => {
  if (!fs.existsSync(SIGNATURE_FILE)) {
    return res.status(httpStatus.NOT_FOUND).json({ status: false, message: 'No signature image is set up' });
  }
  res.set('Cache-Control', 'private, max-age=3600');
  res.set('Content-Type', 'image/png');
  return res.sendFile(SIGNATURE_FILE);
};

// Like catchAsync, but the GePG actions also carry a `problems` list or a
// Middleware `code`, which the generic error handler doesn't surface — this
// shapes the response the same rich way without changing that shared handler.
const gepgAsync = (message, fn) => async (req, res) => {
  try {
    const data = await fn(req, res);
    res.status(httpStatus.OK).json({ status: true, message, data });
  } catch (error) {
    if (!(error instanceof ApiError) || !error.isOperational) logger.error(error);
    res.status(error.statusCode || httpStatus.INTERNAL_SERVER_ERROR).json({
      status: false,
      message: error.message || 'Something went wrong',
      ...(error.problems ? { problems: error.problems } : {}),
      ...(error.code ? { code: error.code } : {}),
    });
  }
};

// ── Operator config ───────────────────────────────────────────────────────────
const getOperatorConfig = catchAsync(async (req, res) => {
  res.json(await invoiceModel.getOperatorConfig());
});

const updateOperatorConfig = catchAsync(async (req, res) => {
  res.json(await invoiceModel.updateOperatorConfig(req.body, req.user.user_id));
});

// ── Invoice items catalog ─────────────────────────────────────────────────────
const createInvoiceItem = catchAsync(async (req, res) => {
  const item = await invoiceModel.createInvoiceItem(req.body, req.user.user_id);
  res.status(httpStatus.CREATED).json(item);
});

const getInvoiceItems = catchAsync(async (req, res) => {
  res.json(await invoiceModel.getInvoiceItems({ status: req.query.status }));
});

const getInvoiceItem = catchAsync(async (req, res) => {
  res.json(await invoiceModel.getInvoiceItemById(req.params.itemId));
});

const updateInvoiceItem = catchAsync(async (req, res) => {
  res.json(await invoiceModel.updateInvoiceItem(req.params.itemId, req.body, req.user.user_id));
});

const deleteInvoiceItem = catchAsync(async (req, res) => {
  await invoiceModel.deleteInvoiceItem(req.params.itemId);
  res.status(httpStatus.NO_CONTENT).send();
});

// ── Invoices ──────────────────────────────────────────────────────────────────
const createInvoice = catchAsync(async (req, res) => {
  const inv = await invoiceModel.createInvoice(req.body, req.user.user_id);
  res.status(httpStatus.CREATED).json(inv);
});

const getInvoices = catchAsync(async (req, res) => {
  res.json(await invoiceModel.getInvoices(req.query));
});

const getInvoice = catchAsync(async (req, res) => {
  res.json(await invoiceModel.getInvoiceById(req.params.invoiceId));
});

const updateInvoice = catchAsync(async (req, res) => {
  res.json(await invoiceModel.updateInvoice(req.params.invoiceId, req.body, req.user.user_id));
});

const approveInvoice = catchAsync(async (req, res) => {
  res.json(await invoiceModel.approveInvoice(req.params.invoiceId, req.user.user_id));
});

// Goes through gepgInvoices (not invoiceModel directly): a bill that is live
// at GePG has to be cancelled there first, and only once GePG agrees.
const cancelInvoice = gepgAsync('Invoice cancelled successfully', (req) =>
  gepgInvoices.cancelInvoice(req.params.invoiceId, req.user.user_id, req.body.reason || null));

const getInvoicePrintData = catchAsync(async (req, res) => {
  res.json(await invoiceModel.getInvoicePrintData(req.params.invoiceId));
});

// ── GePG Middleware ───────────────────────────────────────────────────────────
const requestControlNumber = gepgAsync(
  'Sent to GePG. The control number follows in a moment (use Check status to see it sooner).',
  (req) => gepgInvoices.sendInvoice(req.params.invoiceId, req.user.user_id));

const checkControlNumber = gepgAsync('Status checked with GePG', (req) =>
  gepgInvoices.checkInvoice(req.params.invoiceId, req.user.user_id));

// Signed events from the GePG Middleware (control number, payment, cancellation...).
// NOT behind auth(): the Middleware is not a logged-in user. The request is
// trusted only when its X-Bridge-Signature matches GEPG_CALLBACK_SECRET,
// checked against the exact raw bytes (req.rawBody — see app.js).
const gepgEvents = async (req, res) => {
  const check = gepgInvoices.verifySignature(process.env.GEPG_CALLBACK_SECRET, req.headers['x-bridge-signature'], req.rawBody);
  if (!check.ok) return res.status(httpStatus.UNAUTHORIZED).json({ status: false, message: check.reason });

  try {
    const result = await gepgInvoices.handleEvent(req.body);
    return res.status(httpStatus.OK).json({ status: true, ...result });
  } catch (error) {
    if (error.statusCode && error.statusCode < 500) return res.status(error.statusCode).json({ status: false, message: error.message });
    logger.error(error);
    return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ status: false, message: 'Could not process the event' });
  }
};

// ── Billing ────────────────────────────────────────────────────────────────────
const markAsPaid = catchAsync(async (req, res) => {
  res.json(await invoiceModel.markAsPaid(req.params.invoiceId, req.user.user_id));
});

// finance_officer uploads proof of payment when marking an invoice paid
const uploadEvidence = catchAsync(async (req, res) => {
  if (!req.file)
    return res.status(httpStatus.BAD_REQUEST).json({ message: 'No file uploaded' });

  const payment = await invoiceModel.addPaymentDocument(
    req.params.invoiceId,
    {
      filePath: req.file.path,
      fileName: req.file.originalname,
      notes:    req.body.notes || null,
      documentType: 'evidence',
    },
    req.user.user_id
  );
  res.status(httpStatus.CREATED).json(payment);
});

// training_system_admin issues the official payment receipt back to the customer
const uploadReceipt = catchAsync(async (req, res) => {
  if (!req.file)
    return res.status(httpStatus.BAD_REQUEST).json({ message: 'No file uploaded' });

  const payment = await invoiceModel.addPaymentDocument(
    req.params.invoiceId,
    {
      filePath: req.file.path,
      fileName: req.file.originalname,
      notes:    req.body.notes || null,
      documentType: 'receipt',
    },
    req.user.user_id
  );
  res.status(httpStatus.CREATED).json(payment);
});

// Serves one payment's evidence/receipt file — the only way to reach it now
// (see routes/v1/invoice.route.js: this is behind auth + a download-specific
// rate limiter, and the file itself lives outside the public /uploads mount).
const downloadPaymentFile = catchAsync(async (req, res) => {
  const file = await invoiceModel.getPaymentFile(req.params.invoiceId, req.params.paymentId);
  if (!file || !file.evidence_path || !fs.existsSync(file.evidence_path)) {
    throw new ApiError(httpStatus.NOT_FOUND, 'File not found');
  }
  res.download(file.evidence_path, file.evidence_name || undefined);
});

module.exports = {
  getOperatorConfig, updateOperatorConfig, getSignatureImage,
  createInvoiceItem, getInvoiceItems, getInvoiceItem, updateInvoiceItem, deleteInvoiceItem,
  createInvoice, getInvoices, getInvoice, updateInvoice,
  approveInvoice, cancelInvoice, getInvoicePrintData,
  requestControlNumber, checkControlNumber, gepgEvents,
  markAsPaid, uploadEvidence, uploadReceipt, downloadPaymentFile,
};
