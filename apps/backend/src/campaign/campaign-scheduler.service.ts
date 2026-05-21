import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { AppointmentReminderService } from './appointment-reminder.service';

@Injectable()
export class CampaignSchedulerService {
  private readonly logger = new Logger(CampaignSchedulerService.name);

  constructor(private readonly reminders: AppointmentReminderService) {}

  @Cron('*/5 * * * *')
  async scheduleAppointmentReminders() {
    const scheduled = await this.reminders.scheduleUpcomingReminders();
    if (scheduled.length > 0) {
      this.logger.log(
        JSON.stringify({
          event: 'appointment_reminders_scheduled',
          count: scheduled.length,
        }),
      );
    }
  }

  @Cron('*/30 * * * *')
  async scheduleFollowUpReminders() {
    const scheduled = await this.reminders.scheduleFollowUps();
    if (scheduled.length > 0) {
      this.logger.log(
        JSON.stringify({
          event: 'appointment_followups_scheduled',
          count: scheduled.length,
        }),
      );
    }
  }

  @Cron('* * * * *')
  async dispatchDueCampaignRecipients() {
    const dispatched = await this.reminders.dispatchDueReminders();
    if (dispatched.length > 0) {
      this.logger.log(
        JSON.stringify({
          event: 'campaign_reminders_dispatched',
          count: dispatched.length,
        }),
      );
    }
  }
}
