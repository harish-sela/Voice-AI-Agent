import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateOutboundCampaignsTable1716234600000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'outbound_campaigns',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          { name: 'name', type: 'varchar', length: '200' },
          { name: 'description', type: 'text', isNullable: true },
          {
            name: 'status',
            type: 'enum',
            enum: ['draft', 'scheduled', 'running', 'paused', 'completed'],
            default: "'draft'",
          },
          { name: 'targetLanguage', type: 'varchar', length: '10' },
          { name: 'scriptContent', type: 'text' },
          { name: 'scheduledAt', type: 'timestamptz', isNullable: true },
          { name: 'startedAt', type: 'timestamptz', isNullable: true },
          { name: 'completedAt', type: 'timestamptz', isNullable: true },
          { name: 'targetCount', type: 'integer', default: 0 },
          { name: 'completedCount', type: 'integer', default: 0 },
          { name: 'successCount', type: 'integer', default: 0 },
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

    await queryRunner.createIndex(
      'outbound_campaigns',
      new TableIndex({
        name: 'IDX_CAMPAIGNS_STATUS_DATE',
        columnNames: ['status', 'createdAt'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('outbound_campaigns', true);
  }
}
