import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { CampaignService } from './campaign.service';
import { OutboundCampaign } from './outbound-campaign.entity';
import { AppointmentReminderService } from './appointment-reminder.service';

@Controller('campaigns')
export class CampaignController {
  constructor(
    private svc: CampaignService,
    private reminders: AppointmentReminderService,
  ) {}

  @Post()
  create(@Body() data: Partial<OutboundCampaign>) {
    return this.svc.createCampaign(data);
  }

  @Get()
  findAll() {
    return this.svc.getCampaigns();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.svc.getCampaign(id);
  }

  @Post(':id/recipients')
  addRecipients(@Param('id') id: string, @Body('phoneNumbers') phones: string[]) {
    return this.svc.addRecipients(id, phones);
  }

  @Get(':id/recipients')
  getRecipients(@Param('id') id: string) {
    return this.svc.getRecipients(id);
  }

  @Post('reminders/schedule-upcoming')
  scheduleUpcomingReminders() {
    return this.reminders.scheduleUpcomingReminders();
  }

  @Post('reminders/schedule-followups')
  scheduleFollowUps() {
    return this.reminders.scheduleFollowUps();
  }

  @Post('reminders/dispatch-due')
  dispatchDueReminders(@Body('limit') limit?: number) {
    return this.reminders.dispatchDueReminders(limit);
  }

  @Post('reminders/reschedule/:appointmentId')
  scheduleRescheduleNotice(
    @Param('appointmentId') appointmentId: string,
    @Body('reason') reason?: string,
  ) {
    return this.reminders.scheduleRescheduleNotice(appointmentId, reason);
  }

  @Post('recipients/:recipientId/rejections')
  logRejection(
    @Param('recipientId') recipientId: string,
    @Body('reason') reason: string,
    @Body('notes') notes?: string,
    @Body('payload') payload?: Record<string, any>,
  ) {
    return this.reminders.logRejection(recipientId, reason, notes, payload);
  }
}
