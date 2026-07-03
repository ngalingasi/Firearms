import client from './client';
import type { Instructor, PaginatedResponse } from '../types';

export interface InstructorFilters {
  page?: number;
  limit?: number;
  center_id?: number;
  status?: 'active' | 'inactive';
  search?: string;
}

export const instructorsApi = {
  list:   (params?: InstructorFilters)            => client.get<PaginatedResponse<Instructor>>('/instructors', { params }),
  get:    (id: number)                            => client.get<Instructor>(`/instructors/${id}`),
  create: (data: Partial<Instructor>)             => client.post<Instructor>('/instructors', data),
  update: (id: number, data: Partial<Instructor>) => client.patch<Instructor>(`/instructors/${id}`, data),
  delete: (id: number)                            => client.delete(`/instructors/${id}`),
};
