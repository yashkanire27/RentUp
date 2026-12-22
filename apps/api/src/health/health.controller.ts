import { Controller, Get, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Public } from '../common/decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService
  ) {}

  @Public()
  @Get()
  async check() {
    const db = await this.prisma.ping();
    return {
      status: db.connected ? 'ok' : 'degraded',
      service: 'rentup-borrowly-api',
      brand: this.config.get<string>('brandName'),
      environment: this.config.get<string>('nodeEnv'),
      livePaymentsEnabled: this.config.get<boolean>('livePaymentsEnabled'),
      database: db,
    };
  }
}

@Module({
  controllers: [HealthController],
})
export class HealthModule {}
