import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { FormulasModule } from './formulas/formulas.module.js';
import { PredictionsModule } from './predictions/predictions.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SalesModule } from './sales/sales.module.js';
import { SyncModule } from './sync/sync.module.js';
import { TimetablesModule } from './timetables/timetables.module.js';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    PrismaModule,
    FormulasModule,
    SalesModule,
    PredictionsModule,
    TimetablesModule,
    SyncModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
