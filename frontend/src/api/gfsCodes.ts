import client from './client';

export interface GfsCode {
  gfs_id: number;
  code: string;
  description: string;
  status: 'active' | 'inactive';
  created_by?: number | null;
  created_at: string;
  updated_at: string;
  // present only when fetched with { check: 1 } — whether the GePG Middleware
  // has this code linked to Firearms; null when it couldn't be asked.
  linked_in_middleware?: boolean | null;
}

export const gfsCodesApi = {
  list: (params?: { status?: string; search?: string; check?: 1 }) =>
    client.get<GfsCode[]>('/gfs-codes', { params }),
  create: (data: { code: string; description: string }) =>
    client.post<GfsCode & { warning: string | null }>('/gfs-codes', data),
  update: (id: number, data: { description?: string; status?: 'active' | 'inactive' }) =>
    client.patch<GfsCode>(`/gfs-codes/${id}`, data),
};
