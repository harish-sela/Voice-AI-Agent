import { IsUUID, IsISO8601, IsOptional, IsString, IsNotEmpty } from 'class-validator';

export class BookAppointmentDto {
  @IsUUID()
  patientId: string;

  @IsUUID()
  doctorId: string;

  @IsISO8601()
  scheduledAt: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class RescheduleAppointmentDto {
  @IsUUID()
  appointmentId: string;

  @IsISO8601()
  newScheduledAt: string;
}

export class CancelAppointmentDto {
  @IsUUID()
  appointmentId: string;

  @IsString()
  @IsNotEmpty()
  reason: string;
}

export class CheckAvailabilityDto {
  @IsUUID()
  doctorId: string;

  @IsISO8601()
  date: string; // Only date part considered
}
