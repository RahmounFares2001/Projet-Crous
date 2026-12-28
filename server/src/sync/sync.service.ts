import {
  ConflictException,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { PrismaService } from '../prisma/prisma.service.js';

export interface SyncStatus {
  isRunning: boolean;
  cronSchedule: string;
  lastRunAt: string | null;
  lastStatus: 'never' | 'success' | 'error';
  lastError: string | null;
}

@Injectable()
export class SyncService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SyncService.name);
  private running = false;
  private lastRunAt: string | null = null;
  private lastStatus: 'never' | 'success' | 'error' = 'never';
  private lastError: string | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.DISABLE_AUTO_SYNC === 'true') return;
    try {
      const count = await this.prisma.predictionRun.count();
      if (count === 0) {
        this.logger.log(
          'Base sans prédictions : synchronisation initiale automatique en arrière-plan...',
        );
        setTimeout(() => {
          void this.runSyncOnly().catch((err) => {
            const msg = err instanceof Error ? err.message : String(err);
            this.logger.warn(`Sync initiale ignorée/échouée : ${msg}`);
          });
        }, 1500);
      }
    } catch {
      // Ignore if DB not connected during unit tests
    }
  }

  getStatus(): SyncStatus {
    return {
      isRunning: this.running,
      cronSchedule: '0 3 * * 0 (Europe/Paris)',
      lastRunAt: this.lastRunAt,
      lastStatus: this.lastStatus,
      lastError: this.lastError,
    };
  }

  /** Every Sunday at 03:00 AM (Europe/Paris): full PRONOTE scrape, clean, LightGBM train, and backend sync */
  @Cron('0 3 * * 0', {
    name: 'weekly-pronote-ml-sync',
    timeZone: 'Europe/Paris',
  })
  async handleWeeklyCron(): Promise<void> {
    if (this.running) {
      this.logger.warn('Synchronisation hebdomadaire ignorée : déjà en cours.');
      return;
    }
    try {
      await this.runPipeline();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Échec du cron hebdomadaire : ${msg}`);
    }
  }

  async triggerManualRun(): Promise<SyncStatus> {
    if (this.running) {
      throw new ConflictException('Une synchronisation est déjà en cours.');
    }
    await this.runPipeline();
    return this.getStatus();
  }

  private getPaths() {
    const aiDir =
      process.env.AI_SERVICE_DIR ?? path.resolve(process.cwd(), '../ai-service');
    const pythonBin =
      process.env.AI_PYTHON_BIN ?? path.join(aiDir, '.venv/bin/python');
    const backendUrl =
      process.env.SYNC_BACKEND_URL ??
      `http://localhost:${process.env.PORT ?? 3000}`;
    return { aiDir, pythonBin, backendUrl };
  }

  protected executePython(
    aiDir: string,
    pythonBin: string,
    args: string[],
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawn(pythonBin, args, {
        cwd: aiDir,
        env: process.env,
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      let stderr = '';
      child.stdout.on('data', (chunk: Buffer) => {
        const line = chunk.toString().trim();
        if (line) this.logger.log(`[ai-service] ${line}`);
      });
      child.stderr.on('data', (chunk: Buffer) => {
        stderr += chunk.toString();
      });
      child.on('error', (err) => reject(err));
      child.on('close', (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(
            new Error(
              `Commande ${args.join(' ')} terminée avec code ${code}${stderr ? `: ${stderr.slice(-400)}` : ''}`,
            ),
          );
        }
      });
    });
  }

  async runSyncOnly(): Promise<void> {
    if (this.running) return;
    this.running = true;
    this.lastError = null;
    this.lastRunAt = new Date().toISOString();
    const { aiDir, pythonBin, backendUrl } = this.getPaths();

    try {
      await this.executePython(aiDir, pythonBin, [
        'sync_backend.py',
        '--backend-url',
        backendUrl,
        '--pull-sales',
      ]);
      this.lastStatus = 'success';
      this.logger.log('Synchronisation initiale terminée avec succès.');
    } catch (err) {
      this.lastStatus = 'error';
      this.lastError = err instanceof Error ? err.message : String(err);
      throw err;
    } finally {
      this.running = false;
    }
  }

  async runPipeline(): Promise<void> {
    this.running = true;
    this.lastError = null;
    this.lastRunAt = new Date().toISOString();
    const { aiDir, pythonBin, backendUrl } = this.getPaths();

    try {
      this.logger.log('1/2 Scraping PRONOTE complet (--fresh) + nettoyage...');
      await this.executePython(aiDir, pythonBin, ['main.py', '--fresh']);

      this.logger.log('2/2 Ré-entraînement LightGBM + envoi vers NestJS...');
      await this.executePython(aiDir, pythonBin, [
        'sync_backend.py',
        '--backend-url',
        backendUrl,
        '--pull-sales',
      ]);

      this.lastStatus = 'success';
      this.logger.log('Pipeline hebdomadaire terminé avec succès.');
    } catch (err) {
      this.lastStatus = 'error';
      this.lastError = err instanceof Error ? err.message : String(err);
      throw err;
    } finally {
      this.running = false;
    }
  }
}
