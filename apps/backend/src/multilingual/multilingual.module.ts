import { Module } from '@nestjs/common';
import { MultilingualService } from './multilingual.service';

@Module({
  providers: [MultilingualService],
  exports: [MultilingualService],
})
export class MultilingualModule {}
