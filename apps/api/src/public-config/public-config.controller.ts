import { Controller, Get, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DEFAULT_CANCELLATION_TIERS } from '@rentup/shared';
import { Public } from '../common/decorators/public.decorator';

@Controller('config')
export class PublicConfigController {
  constructor(private readonly config: ConfigService) {}

  @Public()
  @Get('public')
  getPublicConfig() {
    return {
      brandName: this.config.get<string>('brandName'),
      currency: 'INR',
      cities: this.config.get<string[]>('supportedCities'),
      maxReplacementValueInr: this.config.get<number>('maxReplacementValueInr'),
      maxReplacementValuePaise: this.config.get<number>('maxReplacementValuePaise'),
      inspectionWindowHours: this.config.get<number>('inspectionWindowHours'),
      paymentMode: this.config.get<boolean>('livePaymentsEnabled') ? 'live' : 'sandbox',
      devMockOtpEnabled: this.config.get<boolean>('devMockOtpEnabled'),
      cancellationDefaults: DEFAULT_CANCELLATION_TIERS,
    };
  }
}

@Module({
  controllers: [PublicConfigController],
})
export class PublicConfigModule {}
