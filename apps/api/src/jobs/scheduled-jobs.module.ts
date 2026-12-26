import { Injectable, Logger, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DisputesModule, DisputesService } from '../disputes/disputes.module';
import { PromotionsModule, PromotionsService } from '../promotions/promotions.module';

const SWEEP_INTERVAL_MS = 15 * 60 * 1000; // Every 15 minutes

/**
 * Lightweight restart-safe background scheduler.
 * Uses unref()'d intervals (no extra deps) and safely skips when PostgreSQL is unconfigured.
 * - Automatically initiates full deposit refunds after the 12-hour return inspection window.
 * - Automatically expires elapsed paid listing boosts.
 */
@Injectable()
export class ScheduledJobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ScheduledJobsService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly disputes: DisputesService,
    private readonly promotions: PromotionsService
  ) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => {
      void this.runSweep();
    }, SWEEP_INTERVAL_MS);
    this.timer.unref();
    this.logger.log('Scheduled jobs active (12h inspection auto-refund & boost expiry, every 15m).');
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async runSweep(): Promise<void> {
    if (this.running) return;
    const status = await this.prisma.ping();
    if (!status.connected) return;

    this.running = true;
    try {
      const [inspections, boosts] = await Promise.all([
        this.disputes.processExpiredInspections(),
        this.promotions.expireElapsedPromotions(),
      ]);
      if (inspections.processedBookingIds.length > 0 || boosts.expiredCount > 0) {
        this.logger.log(
          `Sweep complete: autoRefundedBookings=${inspections.processedBookingIds.length} expiredBoosts=${boosts.expiredCount}`
        );
      }
    } catch (error) {
      this.logger.error(
        `Scheduled sweep error: ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      this.running = false;
    }
  }
}

@Module({
  imports: [DisputesModule, PromotionsModule],
  providers: [ScheduledJobsService],
})
export class ScheduledJobsModule {}
