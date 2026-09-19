import client from './client';
import type { Invoice, InvoiceItem, OperatorConfig, PaginatedResponse } from '../types';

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
  line_items: InvoiceLineItemInput[];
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
  cancel:  (id: number, reason?: string)              => client.post<Invoice>(`/invoices/${id}/cancel`, { reason }),
  printData: (id: number)                             => client.get<{ invoice: Invoice; operator: OperatorConfig }>(`/invoices/${id}/print`),

  // Billing
  markPaid: (id: number)                              => client.post<Invoice>(`/invoices/${id}/mark-paid`),
  uploadEvidence: (id: number, formData: FormData)    =>
    client.post(`/invoices/${id}/evidence`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  uploadReceipt: (id: number, formData: FormData)     =>
    client.post(`/invoices/${id}/receipt`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
};
