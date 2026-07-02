'use strict';

const httpStatus   = require('http-status');
const catchAsync   = require('../utils/catchAsync');
const invoiceModel = require('../models/invoice.model');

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

const cancelInvoice = catchAsync(async (req, res) => {
  res.json(await invoiceModel.cancelInvoice(
    req.params.invoiceId, req.user.user_id, req.body.reason || null
  ));
});

const getInvoicePrintData = catchAsync(async (req, res) => {
  res.json(await invoiceModel.getInvoicePrintData(req.params.invoiceId));
});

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

module.exports = {
  getOperatorConfig, updateOperatorConfig,
  createInvoiceItem, getInvoiceItems, getInvoiceItem, updateInvoiceItem, deleteInvoiceItem,
  createInvoice, getInvoices, getInvoice, updateInvoice,
  approveInvoice, cancelInvoice, getInvoicePrintData,
  markAsPaid, uploadEvidence, uploadReceipt,
};
