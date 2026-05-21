import { MigrationInterface, QueryRunner, Table, TableForeignKey } from 'typeorm';

export class CreatePatientPreferencesTable1716234300000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'patient_preferences',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          { name: 'patientId', type: 'uuid', isUnique: true },
          {
            name: 'preferredLanguage',
            type: 'enum',
            enum: ['en', 'hi', 'ta'],
            default: "'en'",
          },
          { name: 'allowVoiceCall', type: 'boolean', default: false },
          { name: 'allowSMS', type: 'boolean', default: false },
          { name: 'allowEmail', type: 'boolean', default: true },
          { name: 'preferredCallTime', type: 'time', isNullable: true },
          { name: 'notes', type: 'text', isNullable: true },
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
      'patient_preferences',
      new TableForeignKey({
        columnNames: ['patientId'],
        referencedColumnNames: ['id'],
        referencedTableName: 'patients',
        onDelete: 'CASCADE',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('patient_preferences', true);
  }
}
