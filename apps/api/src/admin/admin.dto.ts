import { BookingMode, RequestStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class ListBookingsQuery {
  @IsOptional()
  @IsIn(['upcoming', 'past', 'cancelled', 'all'])
  view?: 'upcoming' | 'past' | 'cancelled' | 'all';
}

export class CalendarQuery {
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'month must be YYYY-MM' })
  month!: string;
}

export class AdminCancelDto {
  @IsBoolean()
  refund!: boolean;
}

export class ServiceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsInt()
  @Min(5)
  @Max(720)
  durationMin!: number;

  @IsInt()
  @Min(0)
  @Max(240)
  bufferMin!: number;

  @IsInt()
  @Min(0)
  @Max(10_000_00)
  priceCents!: number;

  @IsBoolean()
  active!: boolean;

  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  category?: string | null;

  @IsEnum(BookingMode)
  bookingMode!: BookingMode;
}

export class AddOnDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string | null;

  @IsInt()
  @Min(0)
  @Max(10_000_00)
  priceCents!: number;

  @IsInt()
  @Min(1)
  @Max(50)
  maxQuantity!: number;

  @IsBoolean()
  needsAddress!: boolean;

  @IsBoolean()
  allServices!: boolean;

  /** Used when allServices is false. */
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(200)
  serviceIds!: string[];

  @IsBoolean()
  active!: boolean;

  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class RequestStatusDto {
  @IsEnum(RequestStatus)
  status!: RequestStatus;
}

export class ListRequestsQuery {
  @IsOptional()
  @IsIn(['open', 'all'])
  view?: 'open' | 'all';
}

export class HoursWindowDto {
  @IsInt()
  @Min(0)
  @Max(6)
  weekday!: number;

  @Matches(TIME, { message: 'openTime must be HH:mm' })
  openTime!: string;

  @Matches(TIME, { message: 'closeTime must be HH:mm' })
  closeTime!: string;
}

export class HoursDto {
  @ValidateNested({ each: true })
  @Type(() => HoursWindowDto)
  @ArrayMaxSize(28)
  windows!: HoursWindowDto[];
}

/** Time off in salon local time. No times = whole days. */
export class BlockedTimeDto {
  @Matches(DATE, { message: 'date must be YYYY-MM-DD' })
  date!: string;

  @IsOptional()
  @Matches(DATE, { message: 'endDate must be YYYY-MM-DD' })
  endDate?: string;

  @IsOptional()
  @Matches(TIME, { message: 'startTime must be HH:mm' })
  startTime?: string;

  @ValidateIf((o: BlockedTimeDto) => o.startTime !== undefined)
  @Matches(TIME, { message: 'endTime must be HH:mm' })
  endTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

export class SettingsDto {
  @IsInt()
  @Min(0)
  @Max(168)
  minNoticeHours!: number;

  @IsInt()
  @Min(1)
  @Max(365)
  maxAdvanceDays!: number;

  @IsInt()
  @Min(30)
  @Max(120)
  holdMinutes!: number;

  @IsInt()
  @Min(0)
  @Max(168)
  refundCutoffHours!: number;

  @IsIn([5, 10, 15, 20, 30, 60])
  slotIntervalMin!: number;

  @IsOptional()
  @ValidateIf(
    (o: SettingsDto) =>
      o.adminNotifyEmail !== '' && o.adminNotifyEmail !== null,
  )
  @IsEmail()
  adminNotifyEmail?: string | null;

  @IsInt()
  @Min(0)
  @Max(1_000_00)
  offHoursFeeCents!: number;

  @Matches(TIME, { message: 'offHoursStart must be HH:mm' })
  offHoursStart!: string;

  @Matches(TIME, { message: 'offHoursEnd must be HH:mm' })
  offHoursEnd!: string;

  /** Hour (0–23, studio time) for tomorrow's schedule email; null = off. */
  @IsOptional()
  @ValidateIf((o: SettingsDto) => o.ownerDigestHour !== null)
  @IsInt()
  @Min(0)
  @Max(23)
  ownerDigestHour?: number | null;
}
