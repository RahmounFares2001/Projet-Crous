import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { FormulasModule } from './formulas/formulas.module.js';
import { PredictionsModule } from './predictions/predictions.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SalesModule } from './sales/sales.module.js';
import { TimetablesModule } from './timetables/timetables.module.js';

@Module({
  imports: [
    PrismaModule,
    FormulasModule,
    SalesModule,
    PredictionsModule,
    TimetablesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
