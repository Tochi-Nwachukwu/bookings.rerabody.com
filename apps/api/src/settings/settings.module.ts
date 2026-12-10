import { Global, Module } from '@nestjs/common';
import { PolicyController } from './policy.controller';
import { SettingsService } from './settings.service';

@Global()
@Module({
  controllers: [PolicyController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
