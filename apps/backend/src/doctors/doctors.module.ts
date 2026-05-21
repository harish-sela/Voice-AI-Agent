import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Doctor } from './doctor.entity';
import { DoctorSchedule } from './doctor-schedule.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Doctor, DoctorSchedule])],
  exports: [TypeOrmModule],
})
export class DoctorsModule {}
