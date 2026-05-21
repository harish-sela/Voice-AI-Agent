import { MigrationInterface, QueryRunner, Table, TableIndex, TableForeignKey } from 'typeorm';

export class CreateConversationLogsTable1716234500000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'conversation_logs',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          { name: 'patientId', type: 'uuid' },
          { name: 'role', type: 'varchar', length: '50' },
          { name: 'message', type: 'text' },
          { name: 'language', type: 'varchar', length: '10' },
          { name: 'latencyMs', type: 'integer', isNullable: true },
          { name: 'sessionId', type: 'varchar', length: '255', isNullable: true },
          {
            name: 'createdAt',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP',
          },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'conversation_logs',
      new TableForeignKey({
        columnNames: ['patientId'],
        referencedColumnNames: ['id'],
        referencedTableName: 'patients',
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createIndex(
      'conversation_logs',
      new TableIndex({
        name: 'IDX_CONVERSATION_LOGS_PATIENT_DATE',
        columnNames: ['patientId', 'createdAt'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('conversation_logs', true);
  }
}
