import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsEmail,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class AddOnChoiceDto {
  @IsString()
  @IsNotEmpty()
  id!: string;

  @IsInt()
  @Min(1)
  @Max(50)
  quantity!: number;
}

export class CreateBookingDto {
  @IsString()
  @IsNotEmpty()
  serviceId!: string;

  /** Slot start as returned by GET /availability (ISO, UTC). */
  @IsISO8601({ strict: true })
  start!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsEmail()
  @MaxLength(200)
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => AddOnChoiceDto)
  @ArrayMaxSize(20)
  addOns?: AddOnChoiceDto[];

  /** Required when a chosen add-on needs it (e.g. travel). */
  @IsOptional()
  @IsString()
  @MaxLength(300)
  serviceAddress?: string;
}

export class QuoteQuery {
  @IsString()
  @IsNotEmpty()
  serviceId!: string;

  @IsISO8601({ strict: true })
  start!: string;
}
