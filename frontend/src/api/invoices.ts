import client from './client';
import type { Invoice, InvoiceItem, OperatorConfig, PaginatedResponse } from '../types';

export interface GepgActionResponse<T = Invoice> {
  status: boolean;
  message: string;
  data: T;
  problems?: string[];
  code?: string;
}

export interface InvoiceFilters {
  page?: number;
  limit?: number;
  customer_id?: number;
  status?: string; // comma-separated allowed by backend, e.g. "invoiced,approved"
  date_from?: string;
  date_to?: string;
  search?: string;
}

export interface InvoiceLineItemInput {
  item_id?: number | null;
  schedule_id?: number | null;
  description: string;
  unit?: string;
  quantity: number;
  unit_price: number;
  // Falls back to the catalog item's gfs_code server-side when left out —
  // only a free-text line (no item_id) strictly needs its own.
  gfs_code?: string | null;
  sort_order?: number;
}

export interface InvoiceParticipantInput {
  full_name: string;
  mobile: string;
  amount: number;
  attendee_id?: number | null;
  sort_order?: number;
}

export interface CreateInvoiceInput {
  customer_id: number;
  schedule_id?: number | null;
  issued_date: string;
  due_date?: string | null;
  notes?: string | null;
  wht_enabled?: boolean;
  withholding_tax_rate?: number;
  vat_enabled?: boolean;
  vat_rate?: number;
  // GePG billPayOption: 1 full,2 partial,3 exact,4 any,5 limited. Partial/
  // limited (2/5) only work for a single-line invoice — the Middleware
  // refuses them otherwise.
  pay_option?: 1 | 2 | 3 | 4 | 5;
  min_pay_amount?: number | null;
  line_items: InvoiceLineItemInput[];
  participants?: InvoiceParticipantInput[]; // company customers only
}

// Paginated invoice list responses also carry grand totals for the filtered set
export interface InvoiceListResponse extends PaginatedResponse<Invoice> {
  grand_subtotal: number;
  grand_wht: number;
  grand_vat: number;
  grand_total: number;
}

export const invoicesApi = {
  // Operator config (letterhead details) — training_system_admin only
  getOperatorConfig:    ()                            => client.get<OperatorConfig>('/invoices/operator-config'),
  getSignatureImage:    ()                            => client.get('/invoices/signature', { responseType: 'blob' }),
  updateOperatorConfig: (data: Partial<OperatorConfig>) => client.patch<OperatorConfig>('/invoices/operator-config', data),

  // Invoice items catalog
  listItems:  (params?: { status?: string })          => client.get<InvoiceItem[]>('/invoices/items', { params }),
  getItem:    (id: number)                            => client.get<InvoiceItem>(`/invoices/items/${id}`),
  createItem: (data: Partial<InvoiceItem>)            => client.post<InvoiceItem>('/invoices/items', data),
  updateItem: (id: number, data: Partial<InvoiceItem>) => client.patch<InvoiceItem>(`/invoices/items/${id}`, data),
  deleteItem: (id: number)                            => client.delete(`/invoices/items/${id}`),

  // Invoices
  list:   (params?: InvoiceFilters)                   => client.get<InvoiceListResponse>('/invoices', { params }),
  get:    (id: number)                                => client.get<Invoice>(`/invoices/${id}`),
  create: (data: CreateInvoiceInput)                  => client.post<Invoice>('/invoices', data),
  update: (id: number, data: Partial<CreateInvoiceInput>) => client.patch<Invoice>(`/invoices/${id}`, data),
  approve: (id: number)                               => client.post<Invoice>(`/invoices/${id}/approve`),
  // cancel/requestControlNumber/checkControlNumber go through the GePG-aware
  // controller path, which also carries a `problems` list or a Middleware
  // `code` on failure — so the response is wrapped, not the bare invoice.
  cancel:  (id: number, reason?: string)              => client.post<GepgActionResponse>(`/invoices/${id}/cancel`, { reason }),
  requestControlNumber: (id: number)                  => client.post<GepgActionResponse>(`/invoices/${id}/request-control-number`),
  checkControlNumber: (id: number)                    => client.post<GepgActionResponse<{ invoice: Invoice; outcome: string }>>(`/invoices/${id}/check-control-number`),
  printData: (id: number)                             => client.get<{ invoice: Invoice; operator: OperatorConfig }>(`/invoices/${id}/print`),

  // Billing
  markPaid: (id: number)                              => client.post<Invoice>(`/invoices/${id}/mark-paid`),
  uploadEvidence: (id: number, formData: FormData)    =>
    client.post(`/invoices/${id}/evidence`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  uploadReceipt: (id: number, formData: FormData)     =>
    client.post(`/invoices/${id}/receipt`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  // Evidence/receipt files aren't under a public URL — this goes through the
  // same auth as the rest of the invoice, so it has to be fetched (not a
  // plain <a href>) to carry the Authorization header.
  downloadPaymentFile: (invoiceId: number, paymentId: number) =>
    client.get(`/invoices/${invoiceId}/payments/${paymentId}/file`, { responseType: 'blob' }),
};
