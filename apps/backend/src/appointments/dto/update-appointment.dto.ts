import { IsString, IsOptional, IsBoolean, IsISO8601 } from 'class-validator';

export class UpdateAppointmentDto {
  @IsOptional()
  @IsString()
  customerName?: string;

  @IsOptional()
  @IsISO8601()
  scheduledAt?: string;

  @IsOptional()
  @IsBoolean()
  confirmed?: boolean;
}
