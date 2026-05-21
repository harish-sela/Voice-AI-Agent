import { SupportedLanguage } from '../../config/app-config';

export type AppointmentStatus = 'booked' | 'cancelled' | 'rescheduled';

export interface Appointment {
  id: string;
  patientId: string;
  doctorId: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  reason?: string;
  language?: SupportedLanguage;
  createdAt: string;
  updatedAt: string;
}

export interface BookAppointmentInput {
  patientId: string;
  doctorId: string;
  startTime: string;
  reason?: string;
  language?: SupportedLanguage;
}

export interface CheckAvailabilityInput {
  doctorId: string;
  startTime: string;
}

export interface CancelAppointmentInput {
  appointmentId: string;
  patientId?: string;
  reason?: string;
}

export interface RescheduleAppointmentInput {
  appointmentId: string;
  patientId?: string;
  newStartTime: string;
}

export interface AvailabilityResult {
  available: boolean;
  doctorId: string;
  startTime: string;
  reason?: string;
  conflictingAppointmentId?: string;
  alternatives: string[];
}
