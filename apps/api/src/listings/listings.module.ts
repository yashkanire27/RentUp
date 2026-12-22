import {
  Body,
  Controller,
  Delete,
  Get,
  Module,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { UserRole } from '@rentup/shared';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { VerificationModule } from '../verification/verification.module';
import {
  BlockAvailabilityDto,
  CreateListingDto,
  ModerateListingDto,
  UpdateListingDto,
} from './dto/listings.dto';
import { ListingsService } from './listings.service';

@Controller('listings')
export class ListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Post()
  createDraft(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateListingDto) {
    return this.listingsService.createDraft(user.id, dto);
  }

  @Get('mine')
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.listingsService.listMine(user.id);
  }

  @Patch(':id')
  updateListing(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateListingDto
  ) {
    return this.listingsService.updateListing(user.id, id, dto);
  }

  @Post(':id/submit')
  submitForApproval(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.listingsService.submitForApproval(user.id, id);
  }

  @Post(':id/pause')
  pauseListing(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.listingsService.pauseListing(user.id, id);
  }

  @Delete(':id')
  removeListing(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.listingsService.softDeleteListing(user.id, id);
  }

  @Post(':id/availability')
  blockAvailability(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: BlockAvailabilityDto
  ) {
    return this.listingsService.blockAvailability(user.id, id, dto);
  }

  @Roles(UserRole.ADMIN)
  @Post('admin/:id/moderate')
  moderateListing(
    @Param('id') id: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: ModerateListingDto
  ) {
    return this.listingsService.moderateListing(id, admin, dto);
  }
}

@Module({
  imports: [VerificationModule],
  controllers: [ListingsController],
  providers: [ListingsService],
  exports: [ListingsService],
})
export class ListingsModule {}
