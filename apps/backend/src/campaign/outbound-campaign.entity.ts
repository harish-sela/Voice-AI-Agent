import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index, OneToMany } from 'typeorm';
import { CampaignStatus, CampaignType } from '../common/enums';
import { CampaignRecipient } from './campaign-recipient.entity';

@Entity('outbound_campaigns')
@Index(['status', 'createdAt'])
@Index(['appointmentId', 'type'])
export class OutboundCampaign {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'enum', enum: CampaignStatus, default: CampaignStatus.DRAFT })
  status: CampaignStatus;

  @Column({ type: 'varchar', length: 50, default: CampaignType.APPOINTMENT_REMINDER })
  type: CampaignType;

  @Column('uuid', { nullable: true })
  appointmentId: string;

  @Column({ type: 'varchar', length: 10 })
  targetLanguage: string; // 'en', 'hi', 'ta'

  @Column({ type: 'text' })
  scriptContent: string;

  @Column({ type: 'timestamptz', nullable: true })
  scheduledAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  startedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date;

  @Column({ type: 'integer', default: 0 })
  targetCount: number;

  @Column({ type: 'integer', default: 0 })
  completedCount: number;

  @Column({ type: 'integer', default: 0 })
  successCount: number;

  @Column({ type: 'integer', default: 0 })
  failedCount: number;

  @Column({ type: 'integer', default: 0 })
  rejectedCount: number;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => CampaignRecipient, (recipient) => recipient.campaign, { cascade: true })
  recipients: CampaignRecipient[];
}
