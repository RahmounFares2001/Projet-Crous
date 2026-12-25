import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { InternalApiKeyGuard } from '../common/guards/internal-api-key.guard.js';
import { QuerySalesDto, UpsertSaleDto } from './dto/sale.dto.js';
import { SalesService } from './sales.service.js';

@Controller('api/sales')
export class SalesController {
  constructor(private readonly salesService: SalesService) {}

  @Get()
  findAll(@Query() query: QuerySalesDto) {
    return this.salesService.findAll(query);
  }

  @Get('export')
  @UseGuards(InternalApiKeyGuard)
  exportForTraining() {
    return this.salesService.exportForTraining();
  }

  @Post()
  upsert(@Body() dto: UpsertSaleDto) {
    return this.salesService.upsert(dto);
  }
}
