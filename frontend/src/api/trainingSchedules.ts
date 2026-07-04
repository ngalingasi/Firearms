import client from './client';
import type { TrainingSchedule, TrainingParticipant, ParticipantAttendee, PaginatedResponse } from '../types';

export interface TrainingScheduleFilters {
  page?: number;
  limit?: number;
  module_id?: number;
  center_id?: number;
  instructor_id?: number;
  status?: 'scheduled' | 'ongoing' | 'completed' | 'cancelled';
  from?: string;
  to?: string;
}

export const trainingSchedulesApi = {
  list:   (params?: TrainingScheduleFilters)            => client.get<PaginatedResponse<TrainingSchedule>>('/training-schedules', { params }),
  get:    (id: number)                                  => client.get<TrainingSchedule>(`/training-schedules/${id}`),
  create: (data: Partial<TrainingSchedule>)             => client.post<TrainingSchedule>('/training-schedules', data),
  update: (id: number, data: Partial<TrainingSchedule>) => client.patch<TrainingSchedule>(`/training-schedules/${id}`, data),
  delete: (id: number)                                  => client.delete(`/training-schedules/${id}`),

  listParticipants: (scheduleId: number)                  => client.get<TrainingParticipant[]>(`/training-schedules/${scheduleId}/participants`),
  enroll:            (scheduleId: number, customer_id: number) => client.post<TrainingParticipant>(`/training-schedules/${scheduleId}/participants`, { customer_id }),
  updateParticipantStatus: (participantId: number, enrollment_status: TrainingParticipant['enrollment_status']) =>
    client.patch<TrainingParticipant>(`/training-schedules/participants/${participantId}`, { enrollment_status }),
  removeParticipant: (participantId: number)              => client.delete(`/training-schedules/participants/${participantId}`),

  // Attendees — named individuals attending on behalf of a company enrollment
  listAttendees: (participantId: number)                          => client.get<ParticipantAttendee[]>(`/training-schedules/participants/${participantId}/attendees`),
  addAttendee:   (participantId: number, full_name: string, mobile?: string) =>
    client.post<ParticipantAttendee>(`/training-schedules/participants/${participantId}/attendees`, { full_name, mobile }),
  removeAttendee: (attendeeId: number)                            => client.delete(`/training-schedules/attendees/${attendeeId}`),
};
