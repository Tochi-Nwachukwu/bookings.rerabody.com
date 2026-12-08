import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class SlotsQuery {
  @IsString()
  @IsNotEmpty()
  serviceId!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date!: string;
}

export class DaysQuery {
  @IsString()
  @IsNotEmpty()
  serviceId!: string;

  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'month must be YYYY-MM' })
  month!: string;
}
