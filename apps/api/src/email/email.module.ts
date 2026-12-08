import { Global, Module } from '@nestjs/common';
import { EmailService } from './email.service';
import { NotificationsService } from './notifications.service';

@Global()
@Module({
  providers: [EmailService, NotificationsService],
  exports: [EmailService],
})
export class EmailModule {}
