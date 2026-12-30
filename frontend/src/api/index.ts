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
export { trainingResultsApi } from './trainingResults';
export { invoicesApi } from './invoices';
export { gfsCodesApi } from './gfsCodes';
export type { GfsCode } from './gfsCodes';
export { expensesApi } from './expenses';
export { dashboardApi } from './dashboard';

// ── Users ─────────────────────────────────────────────────────────────────────
export const usersApi = {
  list:   (params?: any)                                        => client.get<PaginatedResponse<UserRecord>>('/users', { params }),
  get:    (id: number)                                          => client.get<UserRecord>(`/users/${id}`),
  create: (data: Partial<UserRecord> & { password?: string })   => client.post<UserRecord>('/users', data),
  update: (id: number, data: Partial<UserRecord>)               => client.patch<UserRecord>(`/users/${id}`, data),
  delete: (id: number)                                          => client.delete(`/users/${id}`),
};
