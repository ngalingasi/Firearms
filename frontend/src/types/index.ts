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

// ── Customers ─────────────────────────────────────────────────────────────────
export interface Customer {
  customer_id:      number;
  customer_type:    'individual' | 'company';
  full_name?:        string | null;
  company_name?:     string | null;
  contact_phone?:    string | null;
  contact_email?:    string | null;
  address?:          string | null;
  id_type?:          string | null;
  id_number?:        string | null;
  status:            'active' | 'inactive';
  notes?:            string | null;
  created_by_name?:  string | null;
  created_at?:       string;
  updated_at?:       string;
}

// ── Weapons ──────────────────────────────────────────────────────────────────
export interface WeaponType {
  weapon_type_id: number;
  name:            string;
  description?:    string | null;
}

export interface Weapon {
  weapon_id:         number;
  name:               string;
  weapon_type_id?:    number | null;
  weapon_type_name?:  string | null;
  customer_id?:               number | null;
  customer_full_name?:        string | null;
  customer_company_name?:     string | null;
  serial_number:      string;
  cfr_car_number?:    string | null;
  manufacturer?:      string | null;
  status:             'available' | 'under_maintenance' | 'retired';
  notes?:             string | null;
  created_by_name?:   string | null;
  created_at?:        string;
  updated_at?:        string;
}

// ── Syllabuses & Topics ─────────────────────────────────────────────────────
export interface Syllabus {
  syllabus_id:      number;
  title:             string;
  description?:      string | null;
  duration?:         string | null;
  objectives?:       string | null;
  status:            'draft' | 'active' | 'archived';
  topic_count?:      number;
  created_by_name?:  string | null;
  created_at?:       string;
  updated_at?:       string;
}

export interface Topic {
  topic_id:              number;
  syllabus_id:            number;
  syllabus_title?:        string | null;
  name:                    string;
  description?:            string | null;
  learning_objectives?:    string | null;
  estimated_duration?:     string | null;
  sequence_order:          number;
  created_at?:             string;
  updated_at?:             string;
}

// ── Regions (Tanzania) ───────────────────────────────────────────────────────
export interface Region {
  region_id: number;
  name:       string;
  zone:       'mainland' | 'zanzibar';
}

// ── Training Centers ─────────────────────────────────────────────────────────
export interface TrainingCenter {
  center_id:         number;
  name:               string;
  region_id?:         number | null;
  region_name?:       string | null;
  region_zone?:       'mainland' | 'zanzibar' | null;
  address?:           string | null;
  contact_phone?:     string | null;
  contact_email?:     string | null;
  capacity?:          number | null;
  status:             'active' | 'inactive';
  created_by_name?:   string | null;
  created_at?:        string;
  updated_at?:        string;
}

// ── Instructors ──────────────────────────────────────────────────────────────
export interface Instructor {
  instructor_id:     number;
  user_id?:           number | null;
  linked_user_name?:  string | null;
  center_id?:         number | null;
  center_name?:       string | null;
  full_name:          string;
  contact_phone?:     string | null;
  contact_email?:     string | null;
  certification?:     string | null;
  status:             'active' | 'inactive';
  created_at?:        string;
  updated_at?:        string;
}

// ── Training Modules ─────────────────────────────────────────────────────────
export interface TrainingModule {
  module_id:          number;
  code?:               string | null;
  name:                string;
  description?:        string | null;
  mask_weight?:        number | null;
  weapon_type_id?:     number | null;
  weapon_type_name?:   string | null;
  syllabus_id?:        number | null;
  syllabus_title?:     string | null;
  topic_id?:           number | null;
  topic_name?:         string | null;
  is_active:           boolean | number;
  created_at?:         string;
  updated_at?:         string;
}

// ── Training Schedules & Participants ───────────────────────────────────────
export interface TrainingSchedule {
  schedule_id:       number;
  module_id:          number;
  module_name?:        string | null;
  center_id?:          number | null;
  center_name?:        string | null;
  instructor_id?:      number | null;
  instructor_name?:    string | null;
  start_date:          string;
  end_date?:           string | null;
  capacity?:           number | null;
  enrolled_count?:     number;
  status:              'scheduled' | 'ongoing' | 'completed' | 'cancelled';
  notes?:              string | null;
  created_at?:         string;
  updated_at?:         string;
}

export interface TrainingParticipant {
  participant_id:            number;
  schedule_id:                 number;
  customer_id:                  number;
  customer_full_name?:          string | null;
  customer_company_name?:       string | null;
  enrollment_status:            'enrolled' | 'attended' | 'no_show' | 'withdrawn';
  created_at?:                  string;
}

// NOTE: remaining firearms-domain types (TrainingResult, Invoice) are added
// phase-by-phase alongside their pages.
