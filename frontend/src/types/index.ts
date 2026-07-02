// ── Auth ──────────────────────────────────────────────────────────────────────
export type UserRole =
  | 'training_system_admin'
  | 'training_admin'
  | 'instructor'
  | 'finance_officer'
  | 'data_entry_officer'
  | 'management_reporting';

export interface User {
  user_id:              number;
  full_name:            string;
  username:             string;
  email:                string;
  mobile?:              string;
  gender?:              string;
  avatar?:              string | null;
  role:                 UserRole;
  status:               'active' | 'inactive';
  must_change_password: number;
}

export interface TokenPair  { token: string; expires: string; }
export interface AuthTokens { access: TokenPair; refresh: TokenPair; }
export interface AuthResponse { user: User; tokens: AuthTokens; }
export interface OtpChannel { type: 'email' | 'sms'; display: string; label: string; }

// ── Pagination ────────────────────────────────────────────────────────────────
export interface PaginatedResponse<T> {
  results: T[];
  page: number;
  limit: number;
  totalPages: number;
  totalResults: number;
}

// ── Users (admin management) ────────────────────────────────────────────────
export interface UserRecord {
  user_id:               number;
  full_name:             string;
  username:              string;
  email?:                string;
  mobile?:               string;
  gender?:                string;
  role:                  UserRole;
  status:                'active' | 'inactive';
  must_change_password?: number;
  created_at?:           string;
}

// ── Errors ────────────────────────────────────────────────────────────────────
export interface ApiErrorResponse {
  message: string;
  errors?:  Record<string, string[]>;
  status?:  number;
}

// NOTE: Firearms-domain types (Customer, Syllabus, Topic, Weapon,
// TrainingCenter, Instructor, TrainingSchedule, TrainingResult, Invoice)
// aren't defined yet — add them alongside the corresponding frontend pages
// when that UI is built (backend models/schema already exist).
