import { MigrationInterface, QueryRunner, Table, TableIndex, TableForeignKey } from 'typeorm';

export class CreateCampaignRecipientsTable1716234700000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'campaign_recipients',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          { name: 'campaignId', type: 'uuid' },
          { name: 'phoneNumber', type: 'varchar', length: '20' },
          { name: 'status', type: 'varchar', length: '50' },
          { name: 'attemptCount', type: 'integer', isNullable: true },
          { name: 'errorMessage', type: 'text', isNullable: true },
          { name: 'completedAt', type: 'timestamptz', isNullable: true },
          {
            name: 'createdAt',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'updatedAt',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP',
          },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'campaign_recipients',
      new TableForeignKey({
        columnNames: ['campaignId'],
        referencedColumnNames: ['id'],
        referencedTableName: 'outbound_campaigns',
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createIndex(
      'campaign_recipients',
      new TableIndex({
        name: 'IDX_CAMPAIGN_RECIPIENTS_CAMPAIGN_STATUS',
        columnNames: ['campaignId', 'status'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('campaign_recipients', true);
  }
}
