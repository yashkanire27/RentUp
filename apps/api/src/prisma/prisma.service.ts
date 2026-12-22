import {
  Global,
  Injectable,
  Logger,
  Module,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit(): Promise<void> {
    if (!process.env.DATABASE_URL) {
      this.logger.warn(
        'DATABASE_URL is not configured. Database-backed routes will return 503 until PostgreSQL is configured.'
      );
      return;
    }

    try {
      await this.$connect();
      this.logger.log('Connected to PostgreSQL.');
    } catch (error) {
      this.logger.warn(
        `Initial PostgreSQL connection failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  async ping(): Promise<{ connected: boolean; latencyMs?: number; error?: string }> {
    if (!process.env.DATABASE_URL) {
      return { connected: false, error: 'DATABASE_URL not configured' };
    }
    const start = Date.now();
    try {
      await this.$queryRaw`SELECT 1`;
      return { connected: true, latencyMs: Date.now() - start };
    } catch (error) {
      return {
        connected: false,
        error: error instanceof Error ? error.message : 'Database unreachable',
      };
    }
  }

  async assertConnected(): Promise<void> {
    const status = await this.ping();
    if (!status.connected) {
      throw new ServiceUnavailableException({
        code: 'DATABASE_UNAVAILABLE',
        message: 'PostgreSQL is not connected. Configure DATABASE_URL and run migrations.',
      });
    }
  }
}

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
