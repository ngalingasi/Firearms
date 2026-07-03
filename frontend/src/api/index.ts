import client from './client';
import type { PaginatedResponse, UserRecord } from '../types';

export { authApi } from './auth';
export { customersApi } from './customers';
export { weaponsApi }   from './weapons';
export { syllabusesApi } from './syllabuses';
export { trainingCentersApi } from './trainingCenters';
export { instructorsApi } from './instructors';
export { trainingModulesApi } from './trainingModules';
export { trainingSchedulesApi } from './trainingSchedules';

// ── Users ─────────────────────────────────────────────────────────────────────
export const usersApi = {
  list:   (params?: any)                                        => client.get<PaginatedResponse<UserRecord>>('/users', { params }),
  get:    (id: number)                                          => client.get<UserRecord>(`/users/${id}`),
  create: (data: Partial<UserRecord> & { password?: string })   => client.post<UserRecord>('/users', data),
  update: (id: number, data: Partial<UserRecord>)               => client.patch<UserRecord>(`/users/${id}`, data),
  delete: (id: number)                                          => client.delete(`/users/${id}`),
};

// ── Invoices ─────────────────────────────────────────────────────────────────
// NOTE: backend billed-party model is now `customer_id` (was `icdv_id`) and
// line items link to `schedule_id` (was `manifest_id`). No frontend UI exists
// yet for this — the old ICDV-shaped Invoices/Billing pages were removed
// pending a rebuild against customers + training schedules.
export const invoicesApi = {
  getOperatorConfig:    ()                 => client.get('/invoices/operator-config'),
  updateOperatorConfig: (data: any)        => client.patch('/invoices/operator-config', data),
  listItems:  (params?: any)               => client.get('/invoices/items', { params }),
  getItem:    (id: number)                 => client.get(`/invoices/items/${id}`),
  createItem: (data: any)                  => client.post('/invoices/items', data),
  updateItem: (id: number, data: any)      => client.patch(`/invoices/items/${id}`, data),
  deleteItem: (id: number)                 => client.delete(`/invoices/items/${id}`),
  list:       (params?: any)               => client.get('/invoices', { params }),
  get:        (id: number)                 => client.get(`/invoices/${id}`),
  create:     (data: any)                  => client.post('/invoices', data),
  update:     (id: number, data: any)      => client.patch(`/invoices/${id}`, data),
  approve:    (id: number)                 => client.post(`/invoices/${id}/approve`),
  cancel:     (id: number, reason?: string)=> client.post(`/invoices/${id}/cancel`, { reason }),
  printData:  (id: number)                 => client.get(`/invoices/${id}/print`),
  markPaid:   (id: number)                 => client.post(`/invoices/${id}/mark-paid`),
  uploadEvidence: (id: number, formData: FormData) =>
    client.post(`/invoices/${id}/evidence`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  uploadReceipt: (id: number, formData: FormData) =>
    client.post(`/invoices/${id}/receipt`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
};
