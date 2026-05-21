import { Injectable } from '@nestjs/common';
import { AppointmentsService } from '../appointments/appointments.service';

export type BackendToolName =
  | 'book_appointment'
  | 'cancel_appointment'
  | 'reschedule_appointment'
  | 'check_availability';

export interface BackendToolCall {
  callId: string;
  name: BackendToolName;
  arguments: Record<string, unknown>;
}

export interface BackendToolResult {
  callId: string;
  name: BackendToolName;
  output: unknown;
}

@Injectable()
export class ToolExecutorService {
  constructor(private readonly appointments: AppointmentsService) {}

  async execute(call: BackendToolCall): Promise<BackendToolResult> {
    switch (call.name) {
      case 'check_availability':
        return {
          callId: call.callId,
          name: call.name,
          output: await this.appointments.checkAvailability({
            doctorId: String(call.arguments.doctorId),
            startTime: String(call.arguments.startTime),
          }),
        };
      case 'book_appointment':
        return {
          callId: call.callId,
          name: call.name,
          output: await this.appointments.bookAppointment({
            patientId: String(call.arguments.patientId),
            doctorId: String(call.arguments.doctorId),
            startTime: String(call.arguments.startTime),
            reason: call.arguments.reason ? String(call.arguments.reason) : undefined,
            language: call.arguments.language as never,
          }),
        };
      case 'cancel_appointment':
        return {
          callId: call.callId,
          name: call.name,
          output: await this.appointments.cancelAppointment({
            appointmentId: String(call.arguments.appointmentId),
            patientId: call.arguments.patientId ? String(call.arguments.patientId) : undefined,
            reason: call.arguments.reason ? String(call.arguments.reason) : undefined,
          }),
        };
      case 'reschedule_appointment':
        return {
          callId: call.callId,
          name: call.name,
          output: await this.appointments.rescheduleAppointment({
            appointmentId: String(call.arguments.appointmentId),
            patientId: call.arguments.patientId ? String(call.arguments.patientId) : undefined,
            newStartTime: String(call.arguments.newStartTime),
          }),
        };
    }
  }
}
