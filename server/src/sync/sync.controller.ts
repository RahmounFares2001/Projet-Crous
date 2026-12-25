import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { InternalApiKeyGuard } from '../common/guards/internal-api-key.guard.js';
import { SyncService } from './sync.service.js';

@Controller('api/sync')
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Get('status')
  getStatus() {
    return this.syncService.getStatus();
  }

  @Post('run')
  @UseGuards(InternalApiKeyGuard)
  triggerRun() {
    return this.syncService.triggerManualRun();
  }
}
