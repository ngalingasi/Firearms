import client from './client';
import type { TrainingResult, PaginatedResponse } from '../types';

export interface TrainingResultFilters {
  page?: number;
  limit?: number;
  schedule_id?: number;
  module_id?: number;
  pass_status?: 'pass' | 'fail';
  certificate_status?: 'not_issued' | 'issued' | 'revoked';
}

export const trainingResultsApi = {
  list:   (params?: TrainingResultFilters)            => client.get<PaginatedResponse<TrainingResult>>('/training-results', { params }),
  get:    (id: number)                                => client.get<TrainingResult>(`/training-results/${id}`),
  record: (data: Partial<TrainingResult>)             => client.post<TrainingResult>('/training-results', data),
  update: (id: number, data: Partial<TrainingResult>) => client.patch<TrainingResult>(`/training-results/${id}`, data),
  delete: (id: number)                                => client.delete(`/training-results/${id}`),
  issueCertificate:  (id: number, certificate_number: string) => client.post<TrainingResult>(`/training-results/${id}/issue-certificate`, { certificate_number }),
  revokeCertificate: (id: number)                              => client.post<TrainingResult>(`/training-results/${id}/revoke-certificate`),
};
