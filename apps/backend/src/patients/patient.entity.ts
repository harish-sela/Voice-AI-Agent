import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany, OneToOne, Index } from 'typeorm';
import { Appointment } from '../appointments/appointment.entity';
import { PatientPreference } from './patient-preference.entity';
import { ConversationLog } from '../conversation/conversation-log.entity';

@Entity('patients')
@Index(['phone'], { unique: true })
@Index(['email'], { unique: true })
export class Patient {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 200 })
  firstName: string;

  @Column({ type: 'varchar', length: 200 })
  lastName: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 20, unique: true })
  phone: string;

  @Column({ type: 'date', nullable: true })
  dateOfBirth: Date;

  @Column({ type: 'varchar', length: 50, nullable: true })
  gender: string;

  @Column({ type: 'text', nullable: true })
  address: string;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => Appointment, (appt) => appt.patient)
  appointments: Appointment[];

  @OneToOne(() => PatientPreference, (pref) => pref.patient, { cascade: true })
  preference: PatientPreference;

  @OneToMany(() => ConversationLog, (log) => log.patient)
  conversationLogs: ConversationLog[];
}
