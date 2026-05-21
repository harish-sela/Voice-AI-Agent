import { Injectable, Logger } from '@nestjs/common';
import { CampaignRecipient } from './campaign-recipient.entity';

export interface DeliveryResult {
  success: boolean;
  providerMessageId?: string;
  rejected?: boolean;
  rejectionReason?: string;
  errorMessage?: string;
}

@Injectable()
export class ReminderDeliveryService {
  private readonly logger = new Logger(ReminderDeliveryService.name);

  async send(recipient: CampaignRecipient): Promise<DeliveryResult> {
    if (!recipient.phoneNumber) {
      return {
        success: false,
        rejected: true,
        rejectionReason: 'missing_phone_number',
        errorMessage: 'Recipient has no phone number',
      };
    }

    if (!recipient.message) {
      return {
        success: false,
        rejected: true,
        rejectionReason: 'missing_message',
        errorMessage: 'Recipient has no reminder message',
      };
    }

    const providerMessageId = `console-${Date.now()}-${recipient.id}`;
    const payload = {
      event: 'appointment_reminder_outbound',
      recipientId: recipient.id,
      appointmentId: recipient.appointmentId,
      phoneNumber: recipient.phoneNumber,
      language: recipient.language,
      reminderType: recipient.reminderType,
      providerMessageId,
    };

    this.logger.log(JSON.stringify(payload));
    console.log('[campaign-delivery]', JSON.stringify({ ...payload, message: recipient.message }));

    return {
      success: true,
      providerMessageId,
    };
  }
}
