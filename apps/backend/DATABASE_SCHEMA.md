# Quick Database Reference

## ER Diagram (ASCII)

```
┌─────────────────┐
│     DOCTOR      │
├─────────────────┤
│ id (PK)         │
│ name            │
│ email (UNIQUE)  │
│ phone           │
│ specialization  │
├─────────────────┤
       │1  (∞)
       ├──────────────────────┐
       │                      │
       ↓                      ↓
┌──────────────────┐  ┌──────────────────┐
│ DOCTORSCHEDULE   │  │  APPOINTMENT     │
├──────────────────┤  ├──────────────────┤
│ id (PK)          │  │ id (PK)          │
│ doctorId (FK)    │  │ patientId (FK)   │
│ dayOfWeek        │  │ doctorId (FK)    │
│ startTime        │  │ scheduledAt      │
│ endTime          │  │ status (enum)    │
│ slotDuration     │  │ notes            │
└──────────────────┘  └──────────────────┘
                              ↑1  (∞)
                              │
                              │
                      ┌─────────────────────┐
                      │      PATIENT        │
                      ├─────────────────────┤
                      │ id (PK)             │
                      │ firstName           │
                      │ lastName            │
                      │ email (UNIQUE)      │
                      │ phone (UNIQUE)      │
                      │ dateOfBirth         │
                      │ gender              │
                      │ address             │
                      └─────────────────────┘
                              │1
                    ┌─────────┴──────────┐
                    ↓1                   ↓∞
        ┌──────────────────┐  ┌──────────────────────┐
        │PATIENTPREFERENCE │  │CONVERSATIONLOG       │
        ├──────────────────┤  ├──────────────────────┤
        │ id (PK)          │  │ id (PK)              │
        │ patientId (FK1:1)│  │ patientId (FK)       │
        │ language (enum)  │  │ role                 │
        │ allowVoiceCall   │  │ message              │
        │ allowSMS         │  │ language             │
        │ allowEmail       │  │ latencyMs            │
        │ preferredTime    │  │ sessionId            │
        └──────────────────┘  └──────────────────────┘


┌────────────────────────────┐
│ OUTBOUNDCAMPAIGN           │
├────────────────────────────┤
│ id (PK)                    │
│ name                       │
│ status (enum)              │
│ targetLanguage             │
│ scriptContent              │
│ scheduledAt                │
│ startedAt                  │
│ completedAt                │
│ targetCount / completedCnt │
└────────────────────────────┘
           │1  (∞)
           │
           ↓
┌────────────────────────────┐
│ CAMPAIGNRECIPIENT          │
├────────────────────────────┤
│ id (PK)                    │
│ campaignId (FK)            │
│ phoneNumber                │
│ status                     │
│ attemptCount               │
│ errorMessage               │
│ completedAt                │
└────────────────────────────┘
```

## Typical Queries

```sql
-- Find doctor availability
SELECT * FROM doctor_schedules 
WHERE doctorId = $1 AND dayOfWeek = $2;

-- List patient appointments
SELECT * FROM appointments 
WHERE patientId = $1 
ORDER BY scheduledAt DESC;

-- Get conversation history with latency stats
SELECT role, message, language, latencyMs, createdAt 
FROM conversation_logs 
WHERE patientId = $1 AND sessionId = $2 
ORDER BY createdAt ASC;

-- Campaign progress
SELECT status, COUNT(*) as count 
FROM campaign_recipients 
WHERE campaignId = $1 
GROUP BY status;

-- Patient multilingual preferences
SELECT p.id, p.email, pp.preferredLanguage, pp.allowVoiceCall
FROM patients p
JOIN patient_preferences pp ON p.id = pp.patientId;
```

## TypeScript Types (Auto-Generated from Entities)

```typescript
interface Doctor {
  id: string;
  name: string;
  email: string;
  phone?: string;
  specialization?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth?: Date;
  gender?: string;
  address?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface Appointment {
  id: string;
  patientId: string;
  doctorId?: string;
  scheduledAt: Date;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'rescheduled';
  notes?: string;
  cancelReason?: string;
  source?: string;
  createdAt: Date;
  updatedAt: Date;
}

// ... (other interfaces)
```

## Performance Tips

1. **Bulk operations**: Use batch inserts for campaign recipients
2. **Query optimization**: Use composite indexes (patientId, scheduledAt)
3. **Read replicas**: Replicate PATIENT and DOCTOR tables for high-traffic reads
4. **Caching**: Cache patient preferences in Redis (already integrated)
5. **Partitioning**: Partition CONVERSATION_LOGS by date for archival

## Connection Pooling

TypeORM default pool: 10-40 connections  
Environment: `DATABASE_URL` or individual env vars  

See `src/data-source.ts` for config.
