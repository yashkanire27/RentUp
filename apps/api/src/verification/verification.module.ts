import { Body, Controller, Get, Module, Param, Post } from '@nestjs/common';
import { UserRole } from '@rentup/shared';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import {
  AddPayoutAccountDto,
  ReviewOwnerVerificationDto,
  SubmitOwnerVerificationDto,
} from './dto/verification.dto';
import { VerificationService } from './verification.service';

@Controller('verification')
export class VerificationController {
  constructor(private readonly verificationService: VerificationService) {}

  @Post('owner/submit')
  submitOwnerVerification(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SubmitOwnerVerificationDto
  ) {
    return this.verificationService.submitOwnerVerification(user.id, dto);
  }

  @Get('owner/status')
  getOwnerStatus(@CurrentUser() user: AuthenticatedUser) {
    return this.verificationService.getOwnerStatus(user.id);
  }

  @Post('owner/payout-account')
  addPayoutAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AddPayoutAccountDto
  ) {
    return this.verificationService.addPayoutAccount(user.id, dto);
  }

  @Get('owner/payout-accounts')
  listPayoutAccounts(@CurrentUser() user: AuthenticatedUser) {
    return this.verificationService.listPayoutAccounts(user.id);
  }

  @Roles(UserRole.ADMIN)
  @Post('admin/:id/review')
  reviewOwnerVerification(
    @Param('id') id: string,
    @CurrentUser() reviewer: AuthenticatedUser,
    @Body() dto: ReviewOwnerVerificationDto
  ) {
    return this.verificationService.reviewOwnerVerification(id, reviewer, dto);
  }
}

@Module({
  controllers: [VerificationController],
  providers: [VerificationService],
  exports: [VerificationService],
})
export class VerificationModule {}
