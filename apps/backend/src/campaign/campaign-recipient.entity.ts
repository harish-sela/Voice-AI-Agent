import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { OutboundCampaign } from './outbound-campaign.entity';
import { CampaignRecipientStatus, ReminderType } from '../common/enums';

@Entity('campaign_recipients')
@Index(['campaignId', 'status'])
@Index(['appointmentId', 'reminderType', 'scheduledFor'])
export class CampaignRecipient {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  campaignId: string;

  @Column('uuid', { nullable: true })
  appointmentId: string;

  @Column('uuid', { nullable: true })
  patientId: string;

  @Column({ type: 'varchar', length: 20 })
  phoneNumber: string;

  @Column({ type: 'varchar', length: 50, default: CampaignRecipientStatus.PENDING })
  status: CampaignRecipientStatus;

  @Column({ type: 'varchar', length: 50, default: ReminderType.INITIAL })
  reminderType: ReminderType;

  @Column({ type: 'varchar', length: 10, default: 'en' })
  language: string;

  @Column({ type: 'text', nullable: true })
  message: string;

  @Column({ type: 'timestamptz', nullable: true })
  scheduledFor: Date;

  @Column({ type: 'integer', default: 0 })
  attemptCount: number;

  @Column({ type: 'text', nullable: true })
  errorMessage: string;

  @Column({ type: 'timestamptz', nullable: true })
  lastAttemptAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  sentAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  rejectedAt: Date;

  @Column({ type: 'varchar', length: 100, nullable: true })
  rejectionReason: string;

  @Column({ type: 'jsonb', nullable: true })
  rejectionPayload: Record<string, any>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => OutboundCampaign, (campaign) => campaign.recipients)
  @JoinColumn({ name: 'campaignId' })
  campaign: OutboundCampaign;
}
