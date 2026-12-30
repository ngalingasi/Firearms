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
  customer_type?:                'individual' | 'company' | null;
  customer_full_name?:          string | null;
  customer_company_name?:       string | null;
  enrollment_status:            'enrolled' | 'attended' | 'no_show' | 'withdrawn';
  created_at?:                  string;
}

export interface ParticipantAttendee {
  attendee_id:      number;
  participant_id:     number;
  full_name:           string;
  mobile?:             string | null;
  created_at?:         string;
}

// ── Training Results & Certificates ─────────────────────────────────────────
export interface TrainingResult {
  result_id:              number;
  participant_id:           number;
  attendee_id?:              number | null;
  attendee_full_name?:       string | null;
  attendee_mobile?:          string | null;
  schedule_id:              number;
  schedule_start_date?:     string | null;
  schedule_end_date?:       string | null;
  module_id:                number;
  module_name?:             string | null;
  customer_full_name?:      string | null;
  customer_company_name?:   string | null;
  score?:                   number | null;
  grade?:                   string | null;
  pass_status?:             'pass' | 'fail' | null;
  instructor_remarks?:      string | null;
  certificate_status:       'not_issued' | 'issued' | 'revoked';
  certificate_number?:      string | null;
  issued_at?:               string | null;
  created_at?:              string;
  updated_at?:              string;
}

// ── Invoices ─────────────────────────────────────────────────────────────────
export interface InvoiceItem {
  item_id:       number;
  name:           string;
  description?:   string | null;
  default_rate:   number;
  unit:           string;
  // GePG revenue code billed for this item — lines copy it at invoice creation.
  gfs_code?:      string | null;
  status:         'active' | 'inactive';
}

export interface InvoiceLineItem {
  line_id:               number;
  invoice_id:              number;
  item_id?:                 number | null;
  catalog_item_name?:       string | null;
  schedule_id?:             number | null;
  schedule_start_date?:     string | null;
  schedule_end_date?:       string | null;
  description:              string;
  unit:                     string;
  quantity:                 number;
  unit_price:               number;
  gfs_code?:                string | null;
  line_total:               number;
  sort_order:               number;
}

export interface InvoiceParticipant {
  invoice_participant_id: number;
  invoice_id:               number;
  attendee_id?:             number | null;
  full_name:                string;
  mobile:                   string;
  amount:                   number;
  sort_order:               number;
}

export interface InvoicePayment {
  payment_id:         number;
  invoice_id:           number;
  source:               'manual' | 'gepg';
  document_type?:       'evidence' | 'receipt' | null;
  amount_paid:          number;
  payment_method?:      string | null;
  payment_reference?:   string | null;
  gepg_transaction_id?: string | null;
  gepg_receipt?:        string | null;
  channel?:             string | null;
  psp_name?:            string | null;
  paid_at:              string;
  paid_by?:             number | null;
  paid_by_name?:        string | null;
  // The API never sends an absolute server path (deliberately), only this filename.
  evidence_name?:       string | null;
  notes?:               string | null;
}

export interface Invoice {
  invoice_id:               number;
  invoice_number:            string;
  customer_id:               number;
  customer_full_name?:       string | null;
  customer_company_name?:    string | null;
  customer_type?:            'individual' | 'company' | null;
  customer_address?:         string | null;
  customer_phone?:           string | null;
  customer_email?:           string | null;
  customer_id_type?:         string | null;
  customer_id_number?:       string | null;
  schedule_id?:              number | null;
  issued_date:               string;
  due_date?:                 string | null;
  status:                    'invoiced' | 'approved' | 'paid' | 'cancelled';
  notes?:                    string | null;
  withholding_tax_rate:      number;
  wht_enabled:               boolean | number;
  vat_enabled:               boolean | number;
  vat_rate:                  number;
  subtotal:                  number;
  withholding_tax_amount:    number;
  vat_amount:                number;
  total_amount:              number;
  // GePG billPayOption: 1 full,2 partial,3 exact,4 any,5 limited
  pay_option:                1 | 2 | 3 | 4 | 5;
  min_pay_amount?:           number | null;
  control_number?:           string | null;
  control_number_status:    'none' | 'requested' | 'issued' | 'failed' | 'cancelled' | 'expired';
  gepg_ref?:                 string | null;
  gepg_sent_at?:             string | null;
  gepg_sent_amount?:         number | null;
  gepg_status_checked_at?:   string | null;
  gepg_failure_code?:        string | null;
  gepg_failure_reason?:      string | null;
  approved_by_name?:         string | null;
  approved_at?:              string | null;
  paid_at?:                  string | null;
  paid_by_name?:             string | null;
  cancelled_at?:             string | null;
  cancellation_reason?:      string | null;
  created_by_name?:          string | null;
  line_count?:               number;
  line_items?:               InvoiceLineItem[];
  participants?:             InvoiceParticipant[];
  payments?:                 InvoicePayment[];
}

export interface OperatorConfig {
  name:          string;
  address:       string;
  phone:         string;
  email:         string;
  tin:           string;
  vrn:           string;
  bank_name:     string;
  bank_account:  string;
  bank_branch:   string;
}

// ── Expenses ─────────────────────────────────────────────────────────────────
export interface ExpenseItem {
  item_id:        number;
  name:           string;
  description?:   string | null;
  default_rate:   number;
  unit:           string;
  status:         'active' | 'inactive';
}

export interface ExpenseLineItem {
  line_id:            number;
  expense_id:          number;
  item_id?:             number | null;
  catalog_item_name?:   string | null;
  description:          string;
  unit:                 string;
  quantity:             number;
  unit_price:           number;
  line_total:           number;
  sort_order:           number;
}

export interface Expense {
  expense_id:               number;
  expense_number:            string;
  customer_id?:              number | null;
  customer_full_name?:       string | null;
  customer_company_name?:    string | null;
  expense_date:              string;
  notes?:                    string | null;
  total_amount:              number;
  created_by_name?:          string | null;
  line_count?:               number;
  line_items?:               ExpenseLineItem[];
  created_at?:               string;
  updated_at?:               string;
}
