import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { AppointmentsModule } from './appointments/appointments.module';
import { DoctorsModule } from './doctors/doctors.module';
import { PatientsModule } from './patients/patients.module';
import { ConversationModule } from './conversation/conversation.module';
import { WebsocketModule } from './websocket/websocket.module';
import { AiOrchestratorModule } from './ai-orchestrator/ai-orchestrator.module';
import { RedisMemoryModule } from './redis-memory/redis-memory.module';
import { LatencyModule } from './latency/latency.module';
import { MultilingualModule } from './multilingual/multilingual.module';
import { CampaignModule } from './campaign/campaign.module';
import { DatabaseLatencyLogger } from './latency/database-latency.logger';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('POSTGRES_HOST', 'localhost'),
        port: parseInt(config.get('POSTGRES_PORT', '5432')),
        username: config.get('POSTGRES_USER', 'voiceai'),
        password: config.get('POSTGRES_PASSWORD', 'change_me'),
        database: config.get('POSTGRES_DB', 'voiceai_db'),
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        synchronize: false,
        logger: new DatabaseLatencyLogger(),
        logging: ['error', 'warn'],
        maxQueryExecutionTime: parseInt(config.get('DB_SLOW_QUERY_MS', '1')),
      }),
    }),
    ScheduleModule.forRoot(),
    AppointmentsModule,
    DoctorsModule,
    PatientsModule,
    ConversationModule,
    WebsocketModule,
    AiOrchestratorModule,
    RedisMemoryModule,
    LatencyModule,
    MultilingualModule,
    CampaignModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
