import {
  Controller,
  Get,
  HttpCode,
  Logger,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { AdminGuard } from '../admin/auth';
import { TokenService } from '../admin/token';
import { webUrl } from '../config/env';
import { GoogleCalendarService } from './google-calendar.service';

const STATE_PURPOSE = 'google-connect';

@Controller('admin/google')
export class GoogleController {
  private readonly log = new Logger(GoogleController.name);

  constructor(
    private readonly google: GoogleCalendarService,
    private readonly tokens: TokenService,
  ) {}

  @Get()
  @UseGuards(AdminGuard)
  status() {
    return this.google.status();
  }

  /** Returns the Google consent URL; the state token proves the owner started it. */
  @Post('connect')
  @HttpCode(200)
  @UseGuards(AdminGuard)
  connect() {
    if (!this.google.configured) {
      return {
        url: null,
        error: 'Google Calendar is not set up on the server yet.',
      };
    }
    const state = this.tokens.sign(
      { purpose: STATE_PURPOSE },
      Date.now(),
      10 * 60,
    );
    return { url: this.google.authUrl(state) };
  }

  /** Google redirects the owner's browser here after consent. */
  @Get('callback')
  async callback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Res() res: Response,
  ) {
    const back = (result: string) =>
      res.redirect(`${webUrl()}/admin/settings?google=${result}`);
    const claims = state
      ? this.tokens.verify<{ purpose?: string }>(state)
      : null;
    if (claims?.purpose !== STATE_PURPOSE) return back('expired');
    if (error || !code) return back('denied');
    try {
      await this.google.connect(code);
      return back('connected');
    } catch (e) {
      this.log.error(`Google connect failed: ${(e as Error).message}`);
      return back('failed');
    }
  }

  @Post('disconnect')
  @HttpCode(200)
  @UseGuards(AdminGuard)
  async disconnect() {
    await this.google.disconnect();
    return this.google.status();
  }
}
