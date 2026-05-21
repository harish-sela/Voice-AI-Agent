import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Patient } from '../patients/patient.entity';

@Entity('conversation_logs')
@Index(['patientId', 'createdAt'])
export class ConversationLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  patientId: string;

  @Column({ type: 'varchar', length: 50 })
  role: string; // 'user', 'assistant', 'system'

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'varchar', length: 10 })
  language: string; // 'en', 'hi', 'ta'

  @Column({ type: 'integer', nullable: true })
  latencyMs: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  sessionId: string;

  @CreateDateColumn()
  createdAt: Date;

  @ManyToOne(() => Patient, (patient) => patient.conversationLogs)
  @JoinColumn({ name: 'patientId' })
  patient: Patient;
}
