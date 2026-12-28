export type AccountStatus = "pending" | "approved" | "rejected" | "suspended";
export type ConnectionStatus = "pending" | "accepted" | "rejected" | "cancelled";

export type AcademicStatus = "active" | "graduation_eligible" | "alumni" | "inactive";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  batch_id: string | null;
  degree: string | null;
  department: string | null;
  graduation_year: number | null;
  registration_number: string | null;
  department_id: string | null;
  enrollment_date: string | null;
  academic_year: number | null;
  academic_year_override: number | null;
  expected_graduation_date: string | null;
  graduation_date_override: string | null;
  graduation_confirmed: boolean;
  graduation_date: string | null;
  graduation_hold: boolean;
  graduation_hold_reason: string | null;
  is_enrolled: boolean;
  academic_status: AcademicStatus;
  current_job: string | null;
  company: string | null;
  city: string | null;
  linkedin_url: string | null;
  bio: string | null;
  skills: string[];
  contact_email: string | null;
  contact_phone: string | null;
  status: AccountStatus;
  status_reason: string | null;
  registration_completed: boolean;
  onboarding_completed: boolean;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Row of the alumni_directory view. */
export interface DirectoryProfile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  batch_id: string | null;
  batch_name: string | null;
  batch_slug: string | null;
  batch_color: string | null;
  degree: string | null;
  department: string | null;
  graduation_year: number | null;
  current_job: string | null;
  company: string | null;
  city: string | null;
  linkedin_url: string | null;
  bio: string | null;
  skills: string[];
  email: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  status: AccountStatus;
  last_seen_at: string | null;
  created_at: string;
  department_id: string | null;
  faculty_id: string | null;
  faculty: string | null;
  duration_years: number | null;
  enrollment_year: number | null;
  academic_status: AcademicStatus;
  academic_year: number | null;
  expected_graduation_date: string | null;
  graduation_date: string | null;
  registration_number: string | null;
}

/** Card shown in Family and Alumni lists. */
export interface PersonCardData {
  id: string;
  full_name: string;
  avatar_url: string | null;
  batch_name: string | null;
  batch_color: string | null;
  department: string | null;
  academic_status: AcademicStatus;
  academic_year: number | null;
  graduation_year?: number | null;
}

/** Row returned by search_people(). Email and registration number only reach admins. */
export interface SearchPerson extends PersonCardData {
  faculty: string | null;
  enrollment_year: number | null;
  registration_number: string | null;
  email: string | null;
  can_open: boolean;
}

/** One batch + program row from get_community_tree(). */
export interface TreeNode {
  batch_id: string | null;
  batch: string | null;
  color: string | null;
  year: number | null;
  department_id: string | null;
  department: string | null;
  degree: string | null;
  faculty_id: string | null;
  faculty: string | null;
  count: number;
}

export interface Program {
  batch_id: string;
  id: string;
  name: string;
  degree: string;
  duration: number;
  faculty: string;
}

export interface Batch {
  id: string;
  name: string;
  slug: string;
  season: string;
  year: number;
  color: string;
  description: string | null;
  is_active: boolean;
  start_date?: string | null;
  member_count?: number;
}

export interface ConnectionInfo {
  id: string;
  status: ConnectionStatus;
  sender_id: string;
  receiver_id: string;
  responded_at: string | null;
  conversation_id: string | null;
}

export interface ConversationSummary {
  conversation_id: string;
  other_user_id: string;
  other_full_name: string;
  other_avatar_url: string | null;
  other_last_seen_at: string | null;
  last_message_at: string | null;
  last_message_preview: string | null;
  last_message_sender: string | null;
  unread_count: number;
  can_message: boolean;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  actor_id: string | null;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  message?: string;
  data?: T;
  fieldErrors?: Record<string, string>;
}
