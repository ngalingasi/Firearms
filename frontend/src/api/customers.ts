import client from './client';
import type { Customer, PaginatedResponse } from '../types';

export interface CustomerFilters {
  page?: number;
  limit?: number;
  customer_type?: 'individual' | 'company';
  status?: 'active' | 'inactive';
  search?: string;
}

export const customersApi = {
  list:   (params?: CustomerFilters)          => client.get<PaginatedResponse<Customer>>('/customers', { params }),
  get:    (id: number)                        => client.get<Customer>(`/customers/${id}`),
  create: (data: Partial<Customer>)           => client.post<Customer>('/customers', data),
  update: (id: number, data: Partial<Customer>) => client.patch<Customer>(`/customers/${id}`, data),
  delete: (id: number)                        => client.delete(`/customers/${id}`),
};
