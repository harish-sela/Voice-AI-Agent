import { MigrationInterface, QueryRunner, Table, TableIndex, TableForeignKey } from 'typeorm';

export class CreateDoctorSchedulesTable1716234100000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'doctor_schedules',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          { name: 'doctorId', type: 'uuid' },
          { name: 'dayOfWeek', type: 'integer', comment: '0=Monday, 6=Sunday' },
          { name: 'startTime', type: 'time' },
          { name: 'endTime', type: 'time' },
          { name: 'slotDurationMinutes', type: 'integer', default: 30 },
          { name: 'isActive', type: 'boolean', default: true },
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
      'doctor_schedules',
      new TableForeignKey({
        columnNames: ['doctorId'],
        referencedColumnNames: ['id'],
        referencedTableName: 'doctors',
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createIndex(
      'doctor_schedules',
      new TableIndex({
        name: 'IDX_DOCTOR_SCHEDULES_DOCTOR_DAY',
        columnNames: ['doctorId', 'dayOfWeek', 'startTime'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('doctor_schedules', true);
  }
}
