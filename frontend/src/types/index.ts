export interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'manager' | 'executive';
  is_active: boolean;
  phone?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  policy_number?: string;
  follow_up_date?: string;
  follow_up_time?: string;
  follow_up_status?: 'follow_up_required' | 'no_reply_from_customer' | 'not_required' | 'agent_intervention_required';
  template_name?: string;
  status: string;
  notes?: string;
  specialty?: string;
  gender?: string;
  age?: number;
  last_error?: string;
  created_at: string;
}

export interface SpecialtyFollowUpStat {
  specialty: string;
  total: number;
  follow_up_required: number;
  not_required: number;
  no_reply: number;
}

export interface WeekdayCount {
  weekday: string;
  count: number;
}

export interface GenderFollowUpStat {
  gender: string;
  total: number;
  not_required_count: number;
  follow_up_required_count: number;
}

export interface AgeBracketStat {
  bracket: string;
  total: number;
  not_required_count: number;
  follow_up_required_count: number;
}

export interface DashboardStats {
  total_customers: number;
  pending_followups: number;
  sent_today: number;
  delivered_today: number;
  read_today: number;
  replied_today: number;
  failed_today: number;
  status_breakdown: { status: string; count: number }[];
  messages_last_7_days: { date: string; count: number }[];
  // Follow-up disposition
  follow_up_required_count: number;
  no_reply_count: number;
  not_required_count: number;
  agent_intervention_count: number;
  followups_due_today: number;
  // Today's disposition counts (follow_up_date == today)
  today_follow_up_required_count: number;
  today_no_reply_count: number;
  today_not_required_count: number;
  today_agent_intervention_count: number;
  customers_messaged_today: number;
  // Analytics
  followup_completion_rate: number;
  specialty_followup_breakdown: SpecialtyFollowUpStat[];
  weekday_followups: WeekdayCount[];
  gender_followup_breakdown: GenderFollowUpStat[];
  age_bracket_breakdown: AgeBracketStat[];
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  notification_type: string;
  is_read: boolean;
  link?: string;
  created_at: string;
}
