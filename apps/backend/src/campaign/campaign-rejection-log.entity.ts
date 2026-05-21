import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { CampaignRecipient } from './campaign-recipient.entity';
import { OutboundCampaign } from './outbound-campaign.entity';

@Entity('campaign_rejection_logs')
@Index(['campaignId', 'createdAt'])
@Index(['recipientId', 'createdAt'])
export class CampaignRejectionLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  campaignId!: string;

  @Column('uuid')
  recipientId!: string;

  @Column('uuid', { nullable: true })
  appointmentId!: string;

  @Column({ type: 'varchar', length: 100 })
  reason!: string;

  @Column({ type: 'text', nullable: true })
  notes!: string;

  @Column({ type: 'jsonb', nullable: true })
  payload!: Record<string, any>;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => OutboundCampaign)
  @JoinColumn({ name: 'campaignId' })
  campaign!: OutboundCampaign;

  @ManyToOne(() => CampaignRecipient)
  @JoinColumn({ name: 'recipientId' })
  recipient!: CampaignRecipient;
}
