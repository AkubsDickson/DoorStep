import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsNumber, IsOptional, IsString } from 'class-validator';
import { PricingService, type SizeBand } from './pricing.service';

class QuoteRequestDto {
  @IsString()
  campusId!: string;

  @IsString()
  pickupPlaceId!: string;

  @IsString()
  dropoffPlaceId!: string;

  @IsIn(['small', 'medium', 'large'])
  sizeBand!: SizeBand;

  @IsOptional()
  @IsBoolean()
  fragile?: boolean;

  @IsOptional()
  @IsBoolean()
  rainMode?: boolean;

  @IsOptional()
  @IsBoolean()
  lateNight?: boolean;

  @IsOptional()
  @IsNumber()
  overrideDistanceMetres?: number;
}

@ApiTags('Pricing')
@Controller('pricing')
export class PricingController {
  constructor(private readonly pricingService: PricingService) {}

  @Post('quote')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Calculate server-authoritative delivery quote in integer pesewas' })
  getQuote(@Body() body: QuoteRequestDto) {
    return this.pricingService.calculateQuote(body);
  }
}
