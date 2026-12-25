import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { InternalApiKeyGuard } from '../common/guards/internal-api-key.guard.js';
import {
  ImportTimetablesDto,
  QueryTimetablesDto,
} from './dto/timetable.dto.js';
import { TimetablesService } from './timetables.service.js';

@Controller('api/timetables')
export class TimetablesController {
  constructor(private readonly timetablesService: TimetablesService) {}

  @Get()
  findAll(@Query() query: QueryTimetablesDto) {
    return this.timetablesService.findAll(query);
  }

  @Post('import')
  @UseGuards(InternalApiKeyGuard)
  importDays(@Body() dto: ImportTimetablesDto) {
    return this.timetablesService.importDays(dto);
  }
}
