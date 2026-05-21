import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConversationLog } from './conversation-log.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ConversationLog])],
  exports: [TypeOrmModule],
})
export class ConversationModule {}
