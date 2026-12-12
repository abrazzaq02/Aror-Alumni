export type AccountStatus = "pending" | "approved" | "rejected" | "suspended";
export type ConnectionStatus = "pending" | "accepted" | "rejected" | "cancelled";
export type ProfileVisibility = "everyone" | "batch" | "connections";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  batch_id: string | null;
  degree: string | null;
  department: string | null;
  graduation_year: number | null;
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

/** Row of the privacy-aware alumni_directory view. */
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
  profile_visibility: ProfileVisibility;
  status: AccountStatus;
  last_seen_at: string | null;
  created_at: string;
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
  member_count?: number;
}

export interface Privacy {
  user_id: string;
  show_avatar: boolean;
  show_contact: boolean;
  show_workplace: boolean;
  show_linkedin: boolean;
  profile_visibility: ProfileVisibility;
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
