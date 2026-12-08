import { Module } from '@nestjs/common';
import { AdminAuthController, AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminAuthService, AdminGuard } from './auth';
import { TokenService } from './token';

@Module({
  controllers: [AdminAuthController, AdminController],
  providers: [AdminService, AdminAuthService, AdminGuard, TokenService],
  exports: [AdminGuard, TokenService],
})
export class AdminModule {}
