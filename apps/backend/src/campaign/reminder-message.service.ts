import { Injectable } from '@nestjs/common';
import { Appointment } from '../appointments/appointment.entity';
import { PreferredLanguage, ReminderType } from '../common/enums';

interface ReminderContext {
  appointment: Appointment;
  language?: string;
  reason?: string;
}

@Injectable()
export class ReminderMessageService {
  render(type: ReminderType, context: ReminderContext): string {
    const language = this.normalizeLanguage(context.language);
    const template = TEMPLATES[type][language] ?? TEMPLATES[type][PreferredLanguage.ENGLISH];
    return template
      .replace('{patientName}', this.patientName(context.appointment))
      .replace('{doctorName}', this.doctorName(context.appointment))
      .replace('{appointmentTime}', this.formatAppointmentTime(context.appointment.scheduledAt))
      .replace('{reason}', context.reason ?? 'the updated schedule');
  }

  private normalizeLanguage(language?: string): PreferredLanguage {
    if (language === PreferredLanguage.HINDI || language === PreferredLanguage.TAMIL) {
      return language;
    }
    return PreferredLanguage.ENGLISH;
  }

  private patientName(appointment: Appointment): string {
    const firstName = appointment.patient?.firstName ?? 'Patient';
    const lastName = appointment.patient?.lastName ?? '';
    return `${firstName} ${lastName}`.trim();
  }

  private doctorName(appointment: Appointment): string {
    return appointment.doctor?.name ?? 'your doctor';
  }

  private formatAppointmentTime(value: Date): string {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    }).format(new Date(value));
  }
}

const TEMPLATES: Record<ReminderType, Record<string, string>> = {
  [ReminderType.INITIAL]: {
    en: 'Reminder: {patientName}, your appointment with {doctorName} is scheduled for {appointmentTime}. Reply RESCHEDULE if you need a new time.',
    hi: '\u0930\u093f\u092e\u093e\u0907\u0902\u0921\u0930: {patientName}, {doctorName} \u0915\u0947 \u0938\u093e\u0925 \u0906\u092a\u0915\u0940 \u0905\u092a\u0949\u0907\u0902\u091f\u092e\u0947\u0902\u091f {appointmentTime} \u092a\u0930 \u0939\u0948. \u0928\u092f\u093e \u0938\u092e\u092f \u091a\u093e\u0939\u093f\u090f \u0924\u094b RESCHEDULE \u0932\u093f\u0916\u0947\u0902.',
    ta: '\u0ba8\u0bbf\u0ba9\u0bc8\u0bb5\u0bc2\u0b9f\u0bcd\u0b9f\u0bb2\u0bcd: {patientName}, {doctorName} \u0b89\u0b9f\u0ba9\u0bbe\u0ba9 \u0b89\u0b99\u0bcd\u0b95\u0bb3\u0bcd \u0ba8\u0bc7\u0bb0\u0bae\u0bcd {appointmentTime}. \u0bb5\u0bc7\u0bb1\u0bc1 \u0ba8\u0bc7\u0bb0\u0bae\u0bcd \u0bb5\u0bc7\u0ba3\u0bcd\u0b9f\u0bc1\u0bae\u0bcd \u0b8e\u0ba9\u0bbf\u0bb2\u0bcd RESCHEDULE \u0b8e\u0ba9 \u0baa\u0ba4\u0bbf\u0bb2\u0bb3\u0bbf\u0b95\u0bcd\u0b95\u0bb5\u0bc1\u0bae\u0bcd.',
  },
  [ReminderType.FOLLOW_UP]: {
    en: 'Follow-up: {patientName}, please confirm you can attend your appointment with {doctorName} at {appointmentTime}.',
    hi: '\u092b\u0949\u0932\u094b-\u0905\u092a: {patientName}, \u0915\u0943\u092a\u092f\u093e \u092a\u0941\u0937\u094d\u091f\u093f \u0915\u0930\u0947\u0902 \u0915\u093f \u0906\u092a {appointmentTime} \u092a\u0930 {doctorName} \u0915\u0947 \u0938\u093e\u0925 \u0905\u092a\u0949\u0907\u0902\u091f\u092e\u0947\u0902\u091f \u092e\u0947\u0902 \u0906 \u0938\u0915\u0924\u0947 \u0939\u0948\u0902.',
    ta: '\u0baa\u0bbf\u0ba9\u0bcd\u0ba4\u0bca\u0b9f\u0bb0\u0bcd: {patientName}, {appointmentTime} \u0ba8\u0bc7\u0bb0\u0ba4\u0bcd\u0ba4\u0bbf\u0bb2\u0bcd {doctorName} \u0b89\u0b9f\u0ba9\u0bbe\u0ba9 \u0ba8\u0bc7\u0bb0\u0ba4\u0bcd\u0ba4\u0bbf\u0bb1\u0bcd\u0b95\u0bc1 \u0bb5\u0bb0 \u0bae\u0bc1\u0b9f\u0bbf\u0baf\u0bc1\u0bae\u0bbe \u0b8e\u0ba9 \u0b89\u0bb1\u0bc1\u0ba4\u0bbf \u0b9a\u0bc6\u0baf\u0bcd\u0baf\u0bb5\u0bc1\u0bae\u0bcd.',
  },
  [ReminderType.RESCHEDULE]: {
    en: 'Reschedule update: {patientName}, your appointment with {doctorName} is now set for {appointmentTime}. Reason: {reason}.',
    hi: '\u0930\u0940\u0936\u0947\u0921\u094d\u092f\u0942\u0932 \u0905\u092a\u0921\u0947\u091f: {patientName}, {doctorName} \u0915\u0947 \u0938\u093e\u0925 \u0906\u092a\u0915\u0940 \u0905\u092a\u0949\u0907\u0902\u091f\u092e\u0947\u0902\u091f \u0905\u092c {appointmentTime} \u092a\u0930 \u0939\u0948. \u0915\u093e\u0930\u0923: {reason}.',
    ta: '\u0bae\u0bb1\u0bc1\u0ba8\u0bc7\u0bb0 \u0baa\u0bc1\u0ba4\u0bc1\u0baa\u0bcd\u0baa\u0bbf\u0baa\u0bcd\u0baa\u0bc1: {patientName}, {doctorName} \u0b89\u0b9f\u0ba9\u0bbe\u0ba9 \u0b89\u0b99\u0bcd\u0b95\u0bb3\u0bcd \u0ba8\u0bc7\u0bb0\u0bae\u0bcd \u0b87\u0baa\u0bcd\u0baa\u0bcb\u0ba4\u0bc1 {appointmentTime}. \u0b95\u0bbe\u0bb0\u0ba3\u0bae\u0bcd: {reason}.',
  },
};
