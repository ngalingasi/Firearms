const httpStatus = require('http-status');
const { query } = require('../config/database');
const ApiError = require('../utils/ApiError');
const { buildPagination } = require('../utils/paginate');
const { CUSTOMER_TYPES, CUSTOMER_STATUSES } = require('../config/statuses');

const SELECT_COLS = `
  c.*,
  u.full_name AS created_by_name`;

const FROM_JOINS = `
  FROM customers c
  LEFT JOIN users u ON u.user_id = c.created_by`;

const createCustomer = async (body, creatorId) => {
  const {
    customer_type   = CUSTOMER_TYPES.INDIVIDUAL,
    full_name       = null,
    company_name    = null,
    contact_phone   = null,
    contact_email   = null,
    address         = null,
    id_type         = null,
    id_number       = null,
    status          = CUSTOMER_STATUSES.ACTIVE,
    notes           = null,
  } = body;

  if (customer_type === CUSTOMER_TYPES.INDIVIDUAL && !full_name) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'full_name is required for individual customers');
  }
  if (customer_type === CUSTOMER_TYPES.COMPANY && !company_name) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'company_name is required for company customers');
  }

  const r = await query(
    `INSERT INTO customers
       (customer_type, full_name, company_name, contact_phone, contact_email,
        address, id_type, id_number, status, notes, created_by)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [customer_type, full_name, company_name, contact_phone, contact_email,
     address, id_type, id_number, status, notes, creatorId]
  );
  return getCustomerById(r.insertId);
};

const getCustomers = async ({ page, limit, customer_type, status, search }) => {
  const { limit: l, offset, paginate } = buildPagination(page, limit);
  let where = '1=1'; const params = [];
  if (customer_type) { where += ' AND c.customer_type=?'; params.push(customer_type); }
  if (status)         { where += ' AND c.status=?';        params.push(status); }
  if (search) {
    where += ` AND (c.full_name LIKE ? OR c.company_name LIKE ? OR c.contact_phone LIKE ?
                    OR c.contact_email LIKE ? OR c.id_number LIKE ?)`;
    const s = `%${search}%`; params.push(s, s, s, s, s);
  }
  const [{ total }] = await query(
    `SELECT COUNT(*) AS total ${FROM_JOINS} WHERE ${where}`, params
  );
  const customers = await query(
    `SELECT ${SELECT_COLS} ${FROM_JOINS} WHERE ${where} ORDER BY c.created_at DESC LIMIT ? OFFSET ?`,
    [...params, l, offset]
  );
  return paginate(customers, total);
};

const getCustomerById = async (id) => {
  const [customer] = await query(`SELECT ${SELECT_COLS} ${FROM_JOINS} WHERE c.customer_id=?`, [id]);
  if (!customer) throw new ApiError(httpStatus.NOT_FOUND, 'Customer not found');
  return customer;
};

const updateCustomer = async (id, body, updaterId) => {
  await getCustomerById(id);
  const {
    customer_type, full_name, company_name, contact_phone, contact_email,
    address, id_type, id_number, status, notes,
  } = body;

  const fields = [];
  const params = [];
  const set = (col, val) => { if (val !== undefined) { fields.push(`${col}=?`); params.push(val); } };

  set('customer_type', customer_type);
  set('full_name', full_name);
  set('company_name', company_name);
  set('contact_phone', contact_phone);
  set('contact_email', contact_email);
  set('address', address);
  set('id_type', id_type);
  set('id_number', id_number);
  set('status', status);
  set('notes', notes);
  fields.push('updated_by=?'); params.push(updaterId);

  if (fields.length) {
    params.push(id);
    await query(`UPDATE customers SET ${fields.join(', ')} WHERE customer_id=?`, params);
  }
  return getCustomerById(id);
};

const deleteCustomer = async (id) => {
  await getCustomerById(id);
  await query('DELETE FROM customers WHERE customer_id=?', [id]);
};

module.exports = {
  createCustomer,
  getCustomers,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
};
