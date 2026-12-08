import { Global, Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { GoogleCalendarService } from './google-calendar.service';
import { GoogleController } from './google.controller';

@Global()
@Module({
  imports: [AdminModule],
  controllers: [GoogleController],
  providers: [GoogleCalendarService],
  exports: [GoogleCalendarService],
})
export class CalendarModule {}
