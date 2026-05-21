# TypeORM & PostgreSQL Database Implementation

## Summary

Implemented production-grade database schema with 8 entities, relationships, indexes, and 8 migrations.

## Entities Created

| Entity | Purpose | Key Fields |
|--------|---------|-----------|
| **Doctor** | Medical practitioners | name, email (unique), phone, specialization, isActive |
| **DoctorSchedule** | Weekly availability | doctorId (FK), dayOfWeek, startTime, endTime, slotDurationMinutes |
| **Patient** | End users | firstName, lastName, email (unique), phone (unique), dateOfBirth, gender, address |
| **PatientPreference** | Multilingual settings | patientId (FK, 1:1), preferredLanguage (enum), allowVoiceCall, allowSMS, allowEmail |
| **Appointment** | Bookings with status | patientId (FK), doctorId (FK), scheduledAt, status (enum), notes, cancelReason, source |
| **ConversationLog** | Voice/text transcripts | patientId (FK), role, message, language, latencyMs, sessionId |
| **OutboundCampaign** | Bulk outreach campaigns | name, status (enum), targetLanguage, scriptContent, scheduledAt, counters |
| **CampaignRecipient** | Call targets | campaignId (FK), phoneNumber, status, attemptCount, errorMessage |

## Enums

```typescript
// AppointmentStatus
PENDING | CONFIRMED | CANCELLED | COMPLETED | RESCHEDULED

// PreferredLanguage
en | hi | ta

// CampaignStatus
DRAFT | SCHEDULED | RUNNING | PAUSED | COMPLETED
```

## Relationships

- **Doctor** → **DoctorSchedule** (1:∞, cascade on delete)
- **Doctor** ← **Appointment** (∞:1)
- **Patient** ← **Appointment** (∞:1)
- **Patient** → **PatientPreference** (1:1, cascade on delete)
- **Patient** ← **ConversationLog** (∞:1)
- **OutboundCampaign** → **CampaignRecipient** (1:∞, cascade on delete)

## Indexes

**Fast lookups:**
- Doctor: email (unique)
- Patient: phone (unique), email (unique)
- Appointment: patientId+scheduledAt, doctorId+scheduledAt, status
- ConversationLog: patientId+createdAt
- DoctorSchedule: doctorId+dayOfWeek+startTime
- Campaign: status+createdAt
- CampaignRecipient: campaignId+status

## Timestamps

All entities include:
- `createdAt` (automatic, based on DB server time)
- `updatedAt` (automatic, updates on any change)

## Migration Files

Located in `src/migrations/`:

| Timestamp | Migration | Purpose |
|-----------|-----------|---------|
| 1716234000000 | CreateDoctorsTable | Doctor table + email unique index |
| 1716234100000 | CreateDoctorSchedulesTable | DoctorSchedule + FK to doctor |
| 1716234200000 | CreatePatientsTable | Patient + phone/email unique indexes |
| 1716234300000 | CreatePatientPreferencesTable | PatientPreference 1:1 with patient |
| 1716234400000 | CreateAppointmentsTable | Appointment + dual FKs + composite indexes |
| 1716234500000 | CreateConversationLogsTable | ConversationLog + latency column |
| 1716234600000 | CreateOutboundCampaignsTable | OutboundCampaign with counters |
| 1716234700000 | CreateCampaignRecipientsTable | CampaignRecipient + status tracking |

## Usage

### Run Migrations

```bash
cd apps/backend
npm install
npm run migration:run
```

### Docker Integration

In `docker-compose.yml`, after services start:
```bash
docker exec voice-ai-backend npm run migration:run
```

### Entity Imports

Entities auto-discovered via TypeORM glob pattern:
```typescript
entities: [__dirname + '/**/*.entity{.ts,.js}']
```

All entity modules (Doctors, Patients, Conversation, Appointments, Campaign) are registered in `AppModule`.

## Database Design Highlights

✓ **Referential integrity** via foreign keys with cascade delete policies  
✓ **Multilingual support** (3 languages: English, Hindi, Tamil)  
✓ **Latency tracking** in conversation logs for performance monitoring  
✓ **Dual status tracking** (appointments + campaigns) with enum constraints  
✓ **Composite indexes** for frequent multi-column queries  
✓ **Unique constraints** on email/phone to prevent duplicates  
✓ **Automatic audit trail** (createdAt, updatedAt timestamps)  

## Next Steps

1. Seed initial data (doctors, test patients, preferences)
2. Add repository pattern for type-safe queries
3. Implement transaction support for multi-entity updates
4. Set up read replicas for high-traffic tables
5. Add audit logging (WHO changed WHAT and WHEN)
6. Create backup/restore strategy
