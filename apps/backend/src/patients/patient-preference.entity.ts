import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToOne, JoinColumn } from 'typeorm';
import { Patient } from './patient.entity';
import { PreferredLanguage } from '../common/enums';

@Entity('patient_preferences')
export class PatientPreference {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  patientId: string;

  @Column({ type: 'enum', enum: PreferredLanguage, default: PreferredLanguage.ENGLISH })
  preferredLanguage: PreferredLanguage;

  @Column({ type: 'boolean', default: false })
  allowVoiceCall: boolean;

  @Column({ type: 'boolean', default: false })
  allowSMS: boolean;

  @Column({ type: 'boolean', default: true })
  allowEmail: boolean;

  @Column({ type: 'time', nullable: true })
  preferredCallTime: string;

  @Column({ type: 'text', nullable: true })
  notes: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToOne(() => Patient, (patient) => patient.preference)
  @JoinColumn({ name: 'patientId' })
  patient: Patient;
}
