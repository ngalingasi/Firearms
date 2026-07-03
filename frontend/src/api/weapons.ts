import client from './client';
import type { Weapon, WeaponType, PaginatedResponse } from '../types';

export interface WeaponFilters {
  page?: number;
  limit?: number;
  weapon_type_id?: number;
  customer_id?: number;
  status?: 'available' | 'under_maintenance' | 'retired';
  search?: string;
}

export const weaponsApi = {
  listTypes:   ()                             => client.get<WeaponType[]>('/weapons/types'),
  createType:  (data: Partial<WeaponType>)    => client.post<WeaponType>('/weapons/types', data),
  deleteType:  (id: number)                   => client.delete(`/weapons/types/${id}`),

  list:   (params?: WeaponFilters)            => client.get<PaginatedResponse<Weapon>>('/weapons', { params }),
  get:    (id: number)                        => client.get<Weapon>(`/weapons/${id}`),
  create: (data: Partial<Weapon>)             => client.post<Weapon>('/weapons', data),
  update: (id: number, data: Partial<Weapon>) => client.patch<Weapon>(`/weapons/${id}`, data),
  delete: (id: number)                        => client.delete(`/weapons/${id}`),
};
