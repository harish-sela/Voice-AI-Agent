import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Patient } from './patient.entity';
import { PatientPreference } from './patient-preference.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Patient, PatientPreference])],
  exports: [TypeOrmModule],
})
export class PatientsModule {}
