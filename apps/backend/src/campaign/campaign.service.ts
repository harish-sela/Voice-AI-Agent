import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OutboundCampaign } from './outbound-campaign.entity';
import { CampaignRecipient } from './campaign-recipient.entity';
import { CampaignRecipientStatus } from '../common/enums';

@Injectable()
export class CampaignService {
  constructor(
    @InjectRepository(OutboundCampaign)
    private campaignRepo: Repository<OutboundCampaign>,
    @InjectRepository(CampaignRecipient)
    private recipientRepo: Repository<CampaignRecipient>,
  ) {}

  async createCampaign(data: Partial<OutboundCampaign>) {
    const campaign = this.campaignRepo.create(data);
    return this.campaignRepo.save(campaign);
  }

  async getCampaigns() {
    return this.campaignRepo.find({ relations: ['recipients'] });
  }

  async getCampaign(id: string) {
    return this.campaignRepo.findOne({ where: { id }, relations: ['recipients'] });
  }

  async addRecipients(campaignId: string, phoneNumbers: string[]) {
    const campaign = await this.campaignRepo.findOneBy({ id: campaignId });
    if (!campaign) throw new Error('Campaign not found');

    const recipients = phoneNumbers.map((phone) =>
      this.recipientRepo.create({
        campaignId,
        phoneNumber: phone,
        status: CampaignRecipientStatus.PENDING,
      }),
    );
    return this.recipientRepo.save(recipients);
  }

  async getRecipients(campaignId: string) {
    return this.recipientRepo.find({
      where: { campaignId },
      order: { createdAt: 'DESC' },
    });
  }
}
