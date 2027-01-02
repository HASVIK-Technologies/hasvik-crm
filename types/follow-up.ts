export type FollowUpType = "CALL" | "MEETING" | "EMAIL" | "WHATSAPP" | "OTHER";
export type FollowUpStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED" | "OVERDUE";

export const FOLLOW_UP_REMINDER_OPTIONS = [
  "10 minutes",
  "15 minutes",
  "30 minutes",
  "45 minutes",
  "1 hour",
] as const;

export type FollowUpReminder = (typeof FOLLOW_UP_REMINDER_OPTIONS)[number];

export interface FollowUpOption {
  id: string;
  label: string;
  subtitle?: string;
}

export interface FollowUpItem {
  tags?: import("@/types/tag").AssignedTag[];
  tagIds?: string[];
  isActive?: boolean;
  businessIsActive?: boolean;
  tenantIsActive?: boolean;
  id: string;
  businessId: string;
  businessName: string;
  businessCity?: string;
  businessPhone?: string;
  businessCallingNumber?: string;
  businessWhatsappNumber?: string;
  businessPhoneNumbers?: Array<{ number?: string; name?: string; type?: string; isPrimary?: boolean }>;
  businessWhatsappNumbers?: Array<{ number?: string; name?: string; type?: string; isPrimary?: boolean }>;
  businessEmail?: string;
  meetingLink?: string;
  assignedToId?: string;
  assignedToName: string;
  businessLeadStatus?: string;
  type: FollowUpType | string;
  status: FollowUpStatus | string;
  scheduledAt: string;
  notes?: string;
  reminder?: string;
  reminderInMinutes?: number;
}

export interface FollowUpNote {
  id: string;
  entityType: "BUSINESS" | "FOLLOW_UP";
  entityId: string;
  content: string;
  createdBy: string;
  createdByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessFollowUpNote {
  id: string;
  businessId: string;
  followUpId: string;
  scheduledAt: string;
  status: string;
  content: string;
  createdByName: string;
  createdAt: string;
}

export interface BusinessFollowUpNotesPage {
  items: BusinessFollowUpNote[];
  page: number;
  limit: number;
  total: number;
  totalPages?: number;
}

export interface FollowUpNotesPage {
  items: FollowUpNote[];
  page: number;
  limit: number;
  total: number;
  totalPages?: number;
}

export interface FollowUpFilters {
  page: number;
  limit: number;
  businessId: string;
  businessName: string;
  assignedTo: string;
  assignedToName: string;
  status: string;
  type: string;
  tagId: string; // Add
  tagName: string; // Add
  fromDate: string;
  toDate: string;
  tab: "all" | "today" | "upcoming" | "overdue";
}

export type FollowUpQueryFilters = Omit<FollowUpFilters, "page" | "limit"> & {
  page?: number;
  limit?: number;
  isCalendarView?: boolean;
  tagIds?: string; // Add
};

export interface FollowUpKpis {
  total: number;
  today: number;
  upcoming: number;
  overdue: number;
}

export interface CreateFollowUpPayload {
  businessId: string;
  assignedTo: string;
  type: FollowUpType | string;
  scheduledAt: string;
  notes?: string;
  reminder?: string;
  reminderInMinutes?: number;
  tagIds?: string[];
  meetingLink?: string;
}

export interface UpdateFollowUpPayload {
  /** "" removes the link; leave undefined to keep it. */
  meetingLink?: string;
  /** UI context for save highlighting; never included in the PATCH body. */
  highlightScheduledAt?: string;
  id: string;
  followUpId?: string;
  businessId?: string;
  assignedTo?: string;
  type?: FollowUpType | string;
  scheduledAt?: string;
  status?: FollowUpStatus | string;
  notes?: string;
  reminder?: string;
  reminderInMinutes?: number;
  tagIds?: string[];
}

export interface UpdateFollowUpStatusPayload {
  id: string;
  status: "COMPLETED" | "CANCELLED";
}
