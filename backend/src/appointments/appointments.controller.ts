import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { AppointmentsService } from './appointments.service';
import type {
  BookAppointmentDto,
  CancelAppointmentDto,
  CheckAvailabilityDto,
  RescheduleAppointmentDto,
} from './dto/appointment.dto';

@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Get()
  listUpcoming() {
    return this.appointments.listUpcoming();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.appointments.getAppointment(id);
  }

  @Post('availability')
  checkAvailability(@Body() request: CheckAvailabilityDto) {
    return this.appointments.checkAvailability(request);
  }

  @Post('book')
  book(@Body() request: BookAppointmentDto) {
    return this.appointments.bookAppointment(request);
  }

  @Post('cancel')
  cancel(@Body() request: CancelAppointmentDto) {
    return this.appointments.cancelAppointment(request);
  }

  @Post('reschedule')
  reschedule(@Body() request: RescheduleAppointmentDto) {
    return this.appointments.rescheduleAppointment(request);
  }
}
