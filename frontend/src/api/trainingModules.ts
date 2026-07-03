import client from './client';
import type { TrainingModule, PaginatedResponse } from '../types';

export interface TrainingModuleFilters {
  page?: number;
  limit?: number;
  weapon_type_id?: number;
  syllabus_id?: number;
  is_active?: boolean;
  search?: string;
}

export const trainingModulesApi = {
  list:   (params?: TrainingModuleFilters)            => client.get<PaginatedResponse<TrainingModule>>('/training-modules', { params }),
  get:    (id: number)                                => client.get<TrainingModule>(`/training-modules/${id}`),
  create: (data: Partial<TrainingModule>)             => client.post<TrainingModule>('/training-modules', data),
  update: (id: number, data: Partial<TrainingModule>) => client.patch<TrainingModule>(`/training-modules/${id}`, data),
  setActive: (id: number, is_active: boolean)         => client.patch<TrainingModule>(`/training-modules/${id}/active`, { is_active }),
  delete: (id: number)                                => client.delete(`/training-modules/${id}`),
};
