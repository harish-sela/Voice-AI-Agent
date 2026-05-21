import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OutboundCampaign } from './outbound-campaign.entity';
import { CampaignRecipient } from './campaign-recipient.entity';
import { CampaignRejectionLog } from './campaign-rejection-log.entity';
import { CampaignService } from './campaign.service';
import { CampaignController } from './campaign.controller';
import { Appointment } from '../appointments/appointment.entity';
import { AppointmentReminderService } from './appointment-reminder.service';
import { CampaignSchedulerService } from './campaign-scheduler.service';
import { ReminderDeliveryService } from './reminder-delivery.service';
import { ReminderMessageService } from './reminder-message.service';

@Module({
  imports: [TypeOrmModule.forFeature([OutboundCampaign, CampaignRecipient, CampaignRejectionLog, Appointment])],
  providers: [
    CampaignService,
    AppointmentReminderService,
    CampaignSchedulerService,
    ReminderDeliveryService,
    ReminderMessageService,
  ],
  controllers: [CampaignController],
  exports: [CampaignService, AppointmentReminderService],
})
export class CampaignModule {}
