import client from './client';

export interface DashboardOverview {
  customers: { total: number; individuals: number; companies: number };
  weapons: { total: number; available: number; under_maintenance: number; retired: number };
  instructors: number;
  modules: number;
  centers: number;
}

export interface UpcomingSchedule {
  schedule_id: number;
  start_date: string;
  end_date: string | null;
  status: string;
  capacity: number | null;
  module_name: string;
  center_name: string | null;
  instructor_name: string | null;
  enrolled_count: number;
}

export interface RecentResult {
  result_id: number;
  score: number | null;
  grade: string | null;
  pass_status: 'pass' | 'fail' | null;
  certificate_status: string;
  created_at: string;
  module_name: string;
  participant_name: string;
}

export interface ResultsSummary {
  this_month: { total: number; passed: number; failed: number; pass_rate: number | null };
  recent: RecentResult[];
}

export interface FinancialSummary {
  outstanding: { count: number; amount: number };
  paid: { count: number; amount: number };
  expenses: { count: number; amount: number };
  this_month: { invoiced: number; expenses: number };
}

export interface DashboardData {
  overview: DashboardOverview;
  upcoming_schedules: UpcomingSchedule[];
  results: ResultsSummary;
  finance: FinancialSummary | null;
}

export const dashboardApi = {
  get: () => client.get<DashboardData>('/dashboard'),
};
