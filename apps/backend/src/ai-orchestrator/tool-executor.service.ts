import { Injectable } from '@nestjs/common';
import { AppointmentsService } from '../appointments/appointments.service';
// import OpenAI SDK or HTTP client as needed

export type ToolName = 'checkAvailability' | 'bookAppointment' | 'cancelAppointment' | 'rescheduleAppointment';

export interface ToolCall {
  tool: ToolName;
  args: Record<string, any>;
}

export interface ToolResult {
  tool: ToolName;
  result: any;
}

@Injectable()
export class ToolExecutorService {
  constructor(private readonly appointments: AppointmentsService) {}

  async execute(toolCall: ToolCall): Promise<ToolResult> {
    switch (toolCall.tool) {
      case 'checkAvailability': {
        // expects doctorId, startTime
        const { doctorId, startTime } = toolCall.args;
        const available = await this.appointments.checkDoctorAvailability({ doctorId, startTime });
        return { tool: 'checkAvailability', result: available };
      }
      case 'bookAppointment': {
        // expects patientId, doctorId, startTime, type
        const { patientId, doctorId, startTime, type } = toolCall.args;
        const booked = await this.appointments.bookAppointment({ patientId, doctorId, startTime, type });
        return { tool: 'bookAppointment', result: booked };
      }
      case 'cancelAppointment': {
        // expects appointmentId
        const { appointmentId } = toolCall.args;
        const cancelled = await this.appointments.cancelAppointment({ appointmentId });
        return { tool: 'cancelAppointment', result: cancelled };
      }
      case 'rescheduleAppointment': {
        // expects appointmentId, newStartTime
        const { appointmentId, newStartTime } = toolCall.args;
        const rescheduled = await this.appointments.rescheduleAppointment({ appointmentId, newStartTime });
        return { tool: 'rescheduleAppointment', result: rescheduled };
      }
      default:
        throw new Error(`Unknown tool: ${toolCall.tool}`);
    }
  }
}
