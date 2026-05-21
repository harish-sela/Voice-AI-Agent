import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany, Index } from 'typeorm';
import { Appointment } from '../appointments/appointment.entity';
import { DoctorSchedule } from './doctor-schedule.entity';

@Entity('doctors')
@Index(['email'], { unique: true })
export class Doctor {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  phone: string;

  @Column({ type: 'text', nullable: true })
  specialization: string;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => Appointment, (appt) => appt.doctor)
  appointments: Appointment[];

  @OneToMany(() => DoctorSchedule, (schedule) => schedule.doctor, { cascade: true })
  schedules: DoctorSchedule[];
}
