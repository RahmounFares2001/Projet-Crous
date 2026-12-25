import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { spawn } from 'node:child_process';
import path from 'node:path';

export interface SyncStatus {
  isRunning: boolean;
  cronSchedule: string;
  lastRunAt: string | null;
  lastStatus: 'never' | 'success' | 'error';
  lastError: string | null;
}

@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);
  private running = false;
  private lastRunAt: string | null = null;
  private lastStatus: 'never' | 'success' | 'error' = 'never';
  private lastError: string | null = null;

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

  async runPipeline(): Promise<void> {
    this.running = true;
    this.lastError = null;
    this.lastRunAt = new Date().toISOString();

    const aiDir =
      process.env.AI_SERVICE_DIR ?? path.resolve(process.cwd(), '../ai-service');
    const pythonBin =
      process.env.AI_PYTHON_BIN ?? path.join(aiDir, '.venv/bin/python');
    const backendUrl =
      process.env.SYNC_BACKEND_URL ??
      `http://localhost:${process.env.PORT ?? 3000}`;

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
