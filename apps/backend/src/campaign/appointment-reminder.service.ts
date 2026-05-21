import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, MoreThan, Repository } from 'typeorm';
import { Appointment } from '../appointments/appointment.entity';
import {
  AppointmentStatus,
  CampaignRecipientStatus,
  CampaignStatus,
  CampaignType,
  PreferredLanguage,
  ReminderType,
} from '../common/enums';
import { CampaignRecipient } from './campaign-recipient.entity';
import { CampaignRejectionLog } from './campaign-rejection-log.entity';
import { OutboundCampaign } from './outbound-campaign.entity';
import { ReminderDeliveryService } from './reminder-delivery.service';
import { ReminderMessageService } from './reminder-message.service';

@Injectable()
export class AppointmentReminderService {
  private readonly logger = new Logger(AppointmentReminderService.name);

  constructor(
    @InjectRepository(Appointment)
    private readonly appointmentRepo: Repository<Appointment>,
    @InjectRepository(OutboundCampaign)
    private readonly campaignRepo: Repository<OutboundCampaign>,
    @InjectRepository(CampaignRecipient)
    private readonly recipientRepo: Repository<CampaignRecipient>,
    @InjectRepository(CampaignRejectionLog)
    private readonly rejectionRepo: Repository<CampaignRejectionLog>,
    private readonly messageService: ReminderMessageService,
    private readonly deliveryService: ReminderDeliveryService,
  ) {}

  async scheduleUpcomingReminders(now = new Date()) {
    const windowEnd = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const reminderTime = new Date(now.getTime() + 5 * 60 * 1000);

    const appointments = await this.appointmentRepo.find({
      where: [
        { status: AppointmentStatus.PENDING, scheduledAt: MoreThan(now) },
        { status: AppointmentStatus.CONFIRMED, scheduledAt: MoreThan(now) },
      ],
      relations: ['patient', 'patient.preference', 'doctor'],
      order: { scheduledAt: 'ASC' },
      take: 100,
    });

    const inWindow = appointments.filter((appointment) => appointment.scheduledAt <= windowEnd);
    const scheduled = [];
    for (const appointment of inWindow) {
      scheduled.push(await this.createReminder(appointment, ReminderType.INITIAL, reminderTime));
    }
    return scheduled.filter(Boolean);
  }

  async scheduleFollowUps(now = new Date()) {
    const followUpStart = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const followUpEnd = new Date(now.getTime() + 4 * 60 * 60 * 1000);

    const appointments = await this.appointmentRepo.find({
      where: [
        { status: AppointmentStatus.PENDING, scheduledAt: MoreThan(followUpStart) },
        { status: AppointmentStatus.CONFIRMED, scheduledAt: MoreThan(followUpStart) },
      ],
      relations: ['patient', 'patient.preference', 'doctor'],
      order: { scheduledAt: 'ASC' },
      take: 100,
    });

    const inWindow = appointments.filter((appointment) => appointment.scheduledAt <= followUpEnd);
    const scheduled = [];
    for (const appointment of inWindow) {
      scheduled.push(await this.createReminder(appointment, ReminderType.FOLLOW_UP, now));
    }
    return scheduled.filter(Boolean);
  }

  async scheduleRescheduleNotice(appointmentId: string, reason?: string) {
    const appointment = await this.appointmentRepo.findOne({
      where: { id: appointmentId },
      relations: ['patient', 'patient.preference', 'doctor'],
    });
    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    return this.createReminder(appointment, ReminderType.RESCHEDULE, new Date(), reason);
  }

  async dispatchDueReminders(limit = 25) {
    const due = await this.recipientRepo.find({
      where: {
        status: CampaignRecipientStatus.PENDING,
        scheduledFor: LessThanOrEqual(new Date()),
      },
      relations: ['campaign'],
      order: { scheduledFor: 'ASC' },
      take: limit,
    });

    const results = [];
    for (const recipient of due) {
      if (recipient.campaign?.status === CampaignStatus.PAUSED) {
        continue;
      }
      results.push(await this.dispatchRecipient(recipient));
    }
    return results;
  }

  async logRejection(recipientId: string, reason: string, notes?: string, payload?: Record<string, any>) {
    const recipient = await this.recipientRepo.findOne({ where: { id: recipientId }, relations: ['campaign'] });
    if (!recipient) {
      throw new NotFoundException('Campaign recipient not found');
    }

    recipient.status = CampaignRecipientStatus.REJECTED;
    recipient.rejectedAt = new Date();
    recipient.rejectionReason = reason;
    recipient.rejectionPayload = payload;
    await this.recipientRepo.save(recipient);

    await this.rejectionRepo.save(
      this.rejectionRepo.create({
        campaignId: recipient.campaignId,
        recipientId: recipient.id,
        appointmentId: recipient.appointmentId,
        reason,
        notes,
        payload,
      }),
    );

    await this.incrementCampaignCounter(recipient.campaignId, 'rejectedCount');
    await this.incrementCampaignCounter(recipient.campaignId, 'completedCount');
    await this.completeCampaignIfFinished(recipient.campaignId);
    return recipient;
  }

  private async createReminder(
    appointment: Appointment,
    reminderType: ReminderType,
    scheduledFor: Date,
    reason?: string,
  ) {
    if (reminderType !== ReminderType.RESCHEDULE) {
      const existing = await this.recipientRepo.findOne({
        where: {
          appointmentId: appointment.id,
          reminderType,
        },
      });
      if (existing) {
        return null;
      }
    }

    const language = appointment.patient?.preference?.preferredLanguage ?? PreferredLanguage.ENGLISH;
    const type = this.campaignTypeForReminder(reminderType);
    const campaign = await this.campaignRepo.save(
      this.campaignRepo.create({
        name: `${type}:${appointment.id}`,
        description: `Automated ${reminderType} reminder for appointment ${appointment.id}`,
        status: CampaignStatus.SCHEDULED,
        type,
        appointmentId: appointment.id,
        targetLanguage: language,
        scriptContent: this.messageService.render(reminderType, { appointment, language, reason }),
        scheduledAt: scheduledFor,
        targetCount: 1,
        metadata: {
          appointmentId: appointment.id,
          reminderType,
        },
      }),
    );

    return this.recipientRepo.save(
      this.recipientRepo.create({
        campaignId: campaign.id,
        appointmentId: appointment.id,
        patientId: appointment.patientId,
        phoneNumber: appointment.patient?.phone,
        status: CampaignRecipientStatus.PENDING,
        reminderType,
        language,
        message: campaign.scriptContent,
        scheduledFor,
        attemptCount: 0,
      }),
    );
  }

  private async dispatchRecipient(recipient: CampaignRecipient) {
    if (recipient.campaign?.status === CampaignStatus.SCHEDULED) {
      recipient.campaign.status = CampaignStatus.RUNNING;
      recipient.campaign.startedAt = recipient.campaign.startedAt ?? new Date();
      await this.campaignRepo.save(recipient.campaign);
    }

    recipient.status = CampaignRecipientStatus.IN_PROGRESS;
    recipient.lastAttemptAt = new Date();
    recipient.attemptCount += 1;
    await this.recipientRepo.save(recipient);

    const result = await this.deliveryService.send(recipient);
    if (result.rejected) {
      return this.logRejection(
        recipient.id,
        result.rejectionReason ?? 'provider_rejected',
        result.errorMessage,
        result,
      );
    }

    if (!result.success) {
      recipient.status = CampaignRecipientStatus.FAILED;
      recipient.errorMessage = result.errorMessage ?? 'Reminder delivery failed';
      await this.recipientRepo.save(recipient);
      await this.incrementCampaignCounter(recipient.campaignId, 'failedCount');
      await this.incrementCampaignCounter(recipient.campaignId, 'completedCount');
      await this.completeCampaignIfFinished(recipient.campaignId);
      return recipient;
    }

    recipient.status = CampaignRecipientStatus.SENT;
    recipient.sentAt = new Date();
    recipient.completedAt = new Date();
    await this.recipientRepo.save(recipient);
    await this.incrementCampaignCounter(recipient.campaignId, 'successCount');
    await this.incrementCampaignCounter(recipient.campaignId, 'completedCount');
    await this.completeCampaignIfFinished(recipient.campaignId);

    this.logger.log(
      JSON.stringify({
        event: 'appointment_reminder_sent',
        recipientId: recipient.id,
        appointmentId: recipient.appointmentId,
        reminderType: recipient.reminderType,
      }),
    );

    return recipient;
  }

  private campaignTypeForReminder(reminderType: ReminderType): CampaignType {
    if (reminderType === ReminderType.FOLLOW_UP) return CampaignType.FOLLOW_UP_REMINDER;
    if (reminderType === ReminderType.RESCHEDULE) return CampaignType.RESCHEDULE_NOTICE;
    return CampaignType.APPOINTMENT_REMINDER;
  }

  private async incrementCampaignCounter(campaignId: string, field: 'completedCount' | 'successCount' | 'failedCount' | 'rejectedCount') {
    await this.campaignRepo.increment({ id: campaignId }, field, 1);
  }

  private async completeCampaignIfFinished(campaignId: string) {
    const campaign = await this.campaignRepo.findOneBy({ id: campaignId });
    if (!campaign) return;

    if (campaign.completedCount >= campaign.targetCount) {
      campaign.status = CampaignStatus.COMPLETED;
      campaign.completedAt = new Date();
      await this.campaignRepo.save(campaign);
    }
  }
}
