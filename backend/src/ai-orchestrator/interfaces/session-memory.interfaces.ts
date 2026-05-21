import { SupportedLanguage } from '../../config/app-config';

export type PendingIntent =
  | 'book_appointment'
  | 'cancel_appointment'
  | 'reschedule_appointment'
  | 'check_availability'
  | null;

export interface ConversationMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  language?: SupportedLanguage;
  timestamp: string;
}

export interface SessionMemory {
  sessionId: string;
  languagePreference: SupportedLanguage;
  pendingIntent: PendingIntent;
  patientContext: {
    patientId: string;
    patientName?: string;
    phoneNumber?: string;
    preferredDoctorId?: string;
  };
  conversationContext: ConversationMessage[];
  updatedAt: string;
}
