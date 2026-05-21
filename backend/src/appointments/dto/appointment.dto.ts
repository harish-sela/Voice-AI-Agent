import {
  BookAppointmentInput,
  CancelAppointmentInput,
  CheckAvailabilityInput,
  RescheduleAppointmentInput,
} from '../../ai-orchestrator/interfaces/appointment.interfaces';

export type CheckAvailabilityDto = CheckAvailabilityInput;
export type BookAppointmentDto = BookAppointmentInput;
export type CancelAppointmentDto = CancelAppointmentInput;
export type RescheduleAppointmentDto = RescheduleAppointmentInput;
