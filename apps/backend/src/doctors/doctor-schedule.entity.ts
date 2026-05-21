import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Doctor } from './doctor.entity';

@Entity('doctor_schedules')
@Index(['doctorId', 'dayOfWeek', 'startTime'])
export class DoctorSchedule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  doctorId: string;

  @Column({ type: 'integer', comment: '0=Monday, 6=Sunday' })
  dayOfWeek: number;

  @Column({ type: 'time' })
  startTime: string;

  @Column({ type: 'time' })
  endTime: string;

  @Column({ type: 'integer', default: 30, comment: 'slot duration in minutes' })
  slotDurationMinutes: number;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => Doctor, (doctor) => doctor.schedules, { eager: true })
  @JoinColumn({ name: 'doctorId' })
  doctor: Doctor;
}
