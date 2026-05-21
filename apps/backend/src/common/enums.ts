export enum AppointmentStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  CANCELLED = 'cancelled',
  COMPLETED = 'completed',
  RESCHEDULED = 'rescheduled',
}

export enum PreferredLanguage {
  ENGLISH = 'en',
  HINDI = 'hi',
  TAMIL = 'ta',
}

export enum CampaignStatus {
  DRAFT = 'draft',
  SCHEDULED = 'scheduled',
  RUNNING = 'running',
  PAUSED = 'paused',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

export enum CampaignType {
  APPOINTMENT_REMINDER = 'appointment_reminder',
  FOLLOW_UP_REMINDER = 'follow_up_reminder',
  RESCHEDULE_NOTICE = 'reschedule_notice',
}

export enum CampaignRecipientStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  SENT = 'sent',
  DELIVERED = 'delivered',
  FAILED = 'failed',
  REJECTED = 'rejected',
}

export enum ReminderType {
  INITIAL = 'initial',
  FOLLOW_UP = 'follow_up',
  RESCHEDULE = 'reschedule',
}
