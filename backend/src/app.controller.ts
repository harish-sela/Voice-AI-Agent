import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  async getHealth() {
    return this.appService.getHealth();
  }

  @Get('health/redis')
  async getRedisHealth() {
    return this.appService.getRedisHealth();
  }

  @Get('health/postgres')
  async getPostgresHealth() {
    return this.appService.getPostgresHealth();
  }

  @Get('health/ai-service')
  async getAiServiceHealth() {
    return this.appService.getAiServiceHealth();
  }
}
