import client from './client';
import type { TrainingCenter, Region, PaginatedResponse } from '../types';

export interface TrainingCenterFilters {
  page?: number;
  limit?: number;
  region_id?: number;
  status?: 'active' | 'inactive';
  search?: string;
}

export const trainingCentersApi = {
  listRegions: ()                                     => client.get<Region[]>('/training-centers/regions'),

  list:   (params?: TrainingCenterFilters)            => client.get<PaginatedResponse<TrainingCenter>>('/training-centers', { params }),
  get:    (id: number)                                => client.get<TrainingCenter>(`/training-centers/${id}`),
  create: (data: Partial<TrainingCenter>)             => client.post<TrainingCenter>('/training-centers', data),
  update: (id: number, data: Partial<TrainingCenter>) => client.patch<TrainingCenter>(`/training-centers/${id}`, data),
  delete: (id: number)                                => client.delete(`/training-centers/${id}`),
};
