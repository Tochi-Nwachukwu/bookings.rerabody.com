import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  AddOnDto,
  AdminCancelDto,
  BlockedTimeDto,
  CalendarQuery,
  HoursDto,
  ListBookingsQuery,
  ListRequestsQuery,
  RequestStatusDto,
  ServiceDto,
  SettingsDto,
} from './admin.dto';
import { AdminService } from './admin.service';
import { AdminAuthService, AdminGuard, LoginDto } from './auth';
import { MAX_UPLOAD_BYTES } from './photo';

@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly auth: AdminAuthService) {}

  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }
}

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('bookings')
  bookings(@Query() q: ListBookingsQuery) {
    return this.admin.listBookings(q.view);
  }

  @Get('calendar')
  calendar(@Query() q: CalendarQuery) {
    return this.admin.calendar(q.month);
  }

  @Get('bookings/:id')
  booking(@Param('id') id: string) {
    return this.admin.getBooking(id);
  }

  @Post('bookings/:id/cancel')
  @HttpCode(200)
  cancel(@Param('id') id: string, @Body() dto: AdminCancelDto) {
    return this.admin.cancelBooking(id, dto.refund);
  }

  @Post('bookings/:id/complete')
  @HttpCode(200)
  complete(@Param('id') id: string) {
    return this.admin.completeBooking(id);
  }

  @Get('services')
  services() {
    return this.admin.listServices();
  }

  @Get('services/:id')
  service(@Param('id') id: string) {
    return this.admin.getService(id);
  }

  @Post('services')
  createService(@Body() dto: ServiceDto) {
    return this.admin.createService(dto);
  }

  @Patch('services/:id')
  updateService(@Param('id') id: string, @Body() dto: ServiceDto) {
    return this.admin.updateService(id, dto);
  }

  /** Multipart upload, field name "photo". */
  @Put('services/:id/photo')
  @UseInterceptors(
    FileInterceptor('photo', {
      limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    }),
  )
  uploadPhoto(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file) throw new BadRequestException('Choose a photo to upload.');
    return this.admin.setServicePhoto(id, file.buffer);
  }

  @Delete('services/:id/photo')
  removePhoto(@Param('id') id: string) {
    return this.admin.removeServicePhoto(id);
  }

  @Get('add-ons')
  addOns() {
    return this.admin.listAddOns();
  }

  @Get('add-ons/:id')
  addOn(@Param('id') id: string) {
    return this.admin.getAddOn(id);
  }

  @Post('add-ons')
  createAddOn(@Body() dto: AddOnDto) {
    return this.admin.createAddOn(dto);
  }

  @Patch('add-ons/:id')
  updateAddOn(@Param('id') id: string, @Body() dto: AddOnDto) {
    return this.admin.updateAddOn(id, dto);
  }

  @Get('requests')
  requests(@Query() q: ListRequestsQuery) {
    return this.admin.listRequests(q.view);
  }

  @Get('requests/:id')
  request(@Param('id') id: string) {
    return this.admin.getRequest(id);
  }

  @Patch('requests/:id')
  setRequestStatus(@Param('id') id: string, @Body() dto: RequestStatusDto) {
    return this.admin.setRequestStatus(id, dto.status);
  }

  @Get('hours')
  hours() {
    return this.admin.listHours();
  }

  @Put('hours')
  replaceHours(@Body() dto: HoursDto) {
    return this.admin.replaceHours(dto.windows);
  }

  @Get('blocked-times')
  blockedTimes() {
    return this.admin.listBlockedTimes();
  }

  @Post('blocked-times')
  addBlockedTime(@Body() dto: BlockedTimeDto) {
    return this.admin.addBlockedTime(dto);
  }

  @Delete('blocked-times/:id')
  removeBlockedTime(@Param('id') id: string) {
    return this.admin.removeBlockedTime(id);
  }

  @Get('settings')
  settings() {
    return this.admin.getSettings();
  }

  @Put('settings')
  updateSettings(@Body() dto: SettingsDto) {
    return this.admin.updateSettings(dto);
  }
}
