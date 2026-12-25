import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  CreateFormulaDto,
  QueryFormulasDto,
  UpdateFormulaDto,
} from './dto/formula.dto.js';
import { FormulasService } from './formulas.service.js';

@Controller('api/formulas')
export class FormulasController {
  constructor(private readonly formulasService: FormulasService) {}

  @Get()
  findAll(@Query() query: QueryFormulasDto) {
    return this.formulasService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.formulasService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateFormulaDto) {
    return this.formulasService.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateFormulaDto) {
    return this.formulasService.update(id, dto);
  }

  @Patch(':id/toggle')
  toggleActive(@Param('id') id: string) {
    return this.formulasService.toggleActive(id);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.formulasService.remove(id);
  }
}
