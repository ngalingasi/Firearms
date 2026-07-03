import client from './client';
import type { Syllabus, Topic, PaginatedResponse } from '../types';

export interface SyllabusFilters {
  page?: number;
  limit?: number;
  status?: 'draft' | 'active' | 'archived';
  search?: string;
}

export interface TopicFilters {
  syllabus_id?: number;
  search?: string;
}

export const syllabusesApi = {
  list:   (params?: SyllabusFilters)            => client.get<PaginatedResponse<Syllabus>>('/syllabuses', { params }),
  get:    (id: number)                          => client.get<Syllabus>(`/syllabuses/${id}`),
  create: (data: Partial<Syllabus>)             => client.post<Syllabus>('/syllabuses', data),
  update: (id: number, data: Partial<Syllabus>) => client.patch<Syllabus>(`/syllabuses/${id}`, data),
  delete: (id: number)                          => client.delete(`/syllabuses/${id}`),

  listTopics:  (params?: TopicFilters)        => client.get<Topic[]>('/syllabuses/topics', { params }),
  getTopic:    (id: number)                   => client.get<Topic>(`/syllabuses/topics/${id}`),
  createTopic: (data: Partial<Topic>)         => client.post<Topic>('/syllabuses/topics', data),
  updateTopic: (id: number, data: Partial<Topic>) => client.patch<Topic>(`/syllabuses/topics/${id}`, data),
  deleteTopic: (id: number)                   => client.delete(`/syllabuses/topics/${id}`),
};
