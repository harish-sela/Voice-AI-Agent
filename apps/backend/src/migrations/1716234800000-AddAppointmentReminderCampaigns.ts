import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAppointmentReminderCampaigns1716234800000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "outbound_campaigns"
        ADD COLUMN IF NOT EXISTS "type" varchar(50) NOT NULL DEFAULT 'appointment_reminder',
        ADD COLUMN IF NOT EXISTS "appointmentId" uuid,
        ADD COLUMN IF NOT EXISTS "failedCount" integer NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "rejectedCount" integer NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "metadata" jsonb
    `);

    await queryRunner.query(`
      ALTER TABLE "campaign_recipients"
        ADD COLUMN IF NOT EXISTS "appointmentId" uuid,
        ADD COLUMN IF NOT EXISTS "patientId" uuid,
        ADD COLUMN IF NOT EXISTS "reminderType" varchar(50) NOT NULL DEFAULT 'initial',
        ADD COLUMN IF NOT EXISTS "language" varchar(10) NOT NULL DEFAULT 'en',
        ADD COLUMN IF NOT EXISTS "message" text,
        ADD COLUMN IF NOT EXISTS "scheduledFor" timestamptz,
        ADD COLUMN IF NOT EXISTS "lastAttemptAt" timestamptz,
        ADD COLUMN IF NOT EXISTS "sentAt" timestamptz,
        ADD COLUMN IF NOT EXISTS "rejectedAt" timestamptz,
        ADD COLUMN IF NOT EXISTS "rejectionReason" varchar(100),
        ADD COLUMN IF NOT EXISTS "rejectionPayload" jsonb
    `);

    await queryRunner.query(`
      UPDATE "campaign_recipients"
      SET "attemptCount" = 0
      WHERE "attemptCount" IS NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "campaign_recipients"
        ALTER COLUMN "attemptCount" SET DEFAULT 0,
        ALTER COLUMN "attemptCount" SET NOT NULL
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "campaign_rejection_logs" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "campaignId" uuid NOT NULL,
        "recipientId" uuid NOT NULL,
        "appointmentId" uuid,
        "reason" varchar(100) NOT NULL,
        "notes" text,
        "payload" jsonb,
        "createdAt" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "FK_campaign_rejection_logs_campaign"
          FOREIGN KEY ("campaignId") REFERENCES "outbound_campaigns"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_campaign_rejection_logs_recipient"
          FOREIGN KEY ("recipientId") REFERENCES "campaign_recipients"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_CAMPAIGNS_APPOINTMENT_TYPE"
        ON "outbound_campaigns" ("appointmentId", "type")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_CAMPAIGN_RECIPIENTS_APPOINTMENT_REMINDER"
        ON "campaign_recipients" ("appointmentId", "reminderType", "scheduledFor")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_CAMPAIGN_REJECTIONS_CAMPAIGN_DATE"
        ON "campaign_rejection_logs" ("campaignId", "createdAt")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_CAMPAIGN_REJECTIONS_RECIPIENT_DATE"
        ON "campaign_rejection_logs" ("recipientId", "createdAt")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_CAMPAIGN_REJECTIONS_RECIPIENT_DATE"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_CAMPAIGN_REJECTIONS_CAMPAIGN_DATE"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_CAMPAIGN_RECIPIENTS_APPOINTMENT_REMINDER"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_CAMPAIGNS_APPOINTMENT_TYPE"');
    await queryRunner.query('DROP TABLE IF EXISTS "campaign_rejection_logs"');

    await queryRunner.query(`
      ALTER TABLE "campaign_recipients"
        DROP COLUMN IF EXISTS "rejectionPayload",
        DROP COLUMN IF EXISTS "rejectionReason",
        DROP COLUMN IF EXISTS "rejectedAt",
        DROP COLUMN IF EXISTS "sentAt",
        DROP COLUMN IF EXISTS "lastAttemptAt",
        DROP COLUMN IF EXISTS "scheduledFor",
        DROP COLUMN IF EXISTS "message",
        DROP COLUMN IF EXISTS "language",
        DROP COLUMN IF EXISTS "reminderType",
        DROP COLUMN IF EXISTS "patientId",
        DROP COLUMN IF EXISTS "appointmentId"
    `);

    await queryRunner.query(`
      ALTER TABLE "campaign_recipients"
        ALTER COLUMN "attemptCount" DROP DEFAULT,
        ALTER COLUMN "attemptCount" DROP NOT NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "outbound_campaigns"
        DROP COLUMN IF EXISTS "metadata",
        DROP COLUMN IF EXISTS "rejectedCount",
        DROP COLUMN IF EXISTS "failedCount",
        DROP COLUMN IF EXISTS "appointmentId",
        DROP COLUMN IF EXISTS "type"
    `);
  }
}
