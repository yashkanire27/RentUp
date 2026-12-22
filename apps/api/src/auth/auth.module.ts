import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { JwtStrategy } from './jwt.strategy';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OtpService } from './otp/otp.service';
import { OTP_PROVIDER_TOKEN } from './otp/otp-provider.interface';
import { MockOtpProvider } from './otp/mock-otp.provider';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('jwtAccessSecret'),
        signOptions: {
          expiresIn: config.get<string>('jwtAccessExpiresIn') || '15m',
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    JwtStrategy,
    AuthService,
    OtpService,
    {
      provide: OTP_PROVIDER_TOKEN,
      useClass: MockOtpProvider,
    },
  ],
  exports: [JwtModule, PassportModule, AuthService],
})
export class AuthModule {}
