import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { FormulasModule } from './formulas/formulas.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [PrismaModule, FormulasModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
