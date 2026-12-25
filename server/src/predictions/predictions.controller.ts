import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { InternalApiKeyGuard } from '../common/guards/internal-api-key.guard.js';
import {
  ImportPredictionRunDto,
  QueryPredictionsDto,
} from './dto/prediction.dto.js';
import { PredictionsService } from './predictions.service.js';

@Controller('api/predictions')
export class PredictionsController {
  constructor(private readonly predictionsService: PredictionsService) {}

  @Get()
  findPredictions(@Query() query: QueryPredictionsDto) {
    return this.predictionsService.findPredictions(query);
  }

  @Get('kpi')
  getKpi(@Query() query: QueryPredictionsDto) {
    return this.predictionsService.getKpi(query);
  }

  @Get('runs')
  listRuns() {
    return this.predictionsService.listRuns();
  }

  @Get('compare')
  compareWithActuals(@Query() query: QueryPredictionsDto) {
    return this.predictionsService.compareWithActuals(query);
  }

  @Post('import')
  @UseGuards(InternalApiKeyGuard)
  importRun(@Body() dto: ImportPredictionRunDto) {
    return this.predictionsService.importRun(dto);
  }
}
