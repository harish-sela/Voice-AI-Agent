# Database Design — TypeORM & PostgreSQL

## Entities Overview

### Core Entities
1. **Doctor** — Medical practitioners with specialization
2. **DoctorSchedule** — Weekly availability slots with duration and time ranges
3. **Patient** — End users booking appointments
4. **PatientPreference** — Multilingual preferences and contact method choices
5. **Appointment** — Booking records with status tracking and relationships
6. **ConversationLog** — Voice/text transcripts with latency metrics
7. **OutboundCampaign** — Bulk voice outreach campaigns
8. **CampaignRecipient** — Individual call targets and attempt tracking

## Schema Relationships

```
Doctor (1) ─── (∞) Appointment
         └── (∞) DoctorSchedule

Patient (1) ─── (∞) Appointment
        ├── (1) PatientPreference
        └── (∞) ConversationLog

OutboundCampaign (1) ─── (∞) CampaignRecipient
```

## Key Features

✓ **Indexes** on frequently queried columns  
✓ **Enums** for status tracking (AppointmentStatus, CampaignStatus, PreferredLanguage)  
✓ **Timestamps** (createdAt, updatedAt) on all entities  
✓ **Multilingual support** via PreferredLanguage enum and conversation logs  
✓ **Latency tracking** in ConversationLog entity  
✓ **Cascade deletes** for referential integrity  

## Migrations

All migrations are in `src/migrations/` and follow TypeORM naming convention (timestamp prefix).

### Available Commands

```bash
# Install backend dependencies (includes ts-node, typeorm)
npm install

# Run all pending migrations (creates tables)
npm run migration:run

# Revert last migration
npm run migration:revert

# Generate a new migration after modifying entities
npm run migration:generate -- src/migrations/[name]
```

## Environment Setup

Create `.env` file in backend root:
```env
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_USER=voiceai
POSTGRES_PASSWORD=change_me
POSTGRES_DB=voiceai_db
NODE_ENV=development
```

## Migration Sequence

Migrations run in timestamp order:
1. `1716234000000` — Doctor table + index
2. `1716234100000` — DoctorSchedule + FK to Doctor
3. `1716234200000` — Patient table + unique indexes
4. `1716234300000` — PatientPreference + FK to Patient
5. `1716234400000` — Appointment + FKs to Patient/Doctor + composite indexes
6. `1716234500000` — ConversationLog + FK to Patient + latency column
7. `1716234600000` — OutboundCampaign table
8. `1716234700000` — CampaignRecipient + FK to Campaign

## Running Migrations with Docker Compose

After `docker compose up`:
```bash
docker exec -it $(docker ps -q -f ancestor=voice-ai-backend:latest) npm run migration:run
```

## Next Steps

- Add database seeding scripts (seed doctors, test patients)
- Implement repository pattern for data access
- Add database transaction support for multi-step operations
- Set up read replicas for high-traffic queries (Doctor, PatientPreference)
