import {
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
  UseGuards,
} from '@nestjs/common';
import {
  AdminCancelDto,
  BlockedTimeDto,
  HoursDto,
  ListBookingsQuery,
  ServiceDto,
  SettingsDto,
} from './admin.dto';
import { AdminService } from './admin.service';
import { AdminAuthService, AdminGuard, LoginDto } from './auth';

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
