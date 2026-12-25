import { ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { SyncService } from './sync.service.js';

class TestableSyncService extends SyncService {
  executeSpy = vi.fn().mockResolvedValue(undefined);

  protected override executePython(
    aiDir: string,
    pythonBin: string,
    args: string[],
  ): Promise<void> {
    return this.executeSpy(aiDir, pythonBin, args);
  }
}

describe('SyncService', () => {
  it('runs fresh scrape then sync_backend with --pull-sales', async () => {
    const svc = new TestableSyncService();
    const status = await svc.triggerManualRun();

    expect(status.lastStatus).toBe('success');
    expect(status.isRunning).toBe(false);
    expect(svc.executeSpy).toHaveBeenNthCalledWith(
      1,
      expect.any(String),
      expect.any(String),
      ['main.py', '--fresh'],
    );
    expect(svc.executeSpy).toHaveBeenNthCalledWith(
      2,
      expect.any(String),
      expect.any(String),
      expect.arrayContaining(['sync_backend.py', '--pull-sales']),
    );
  });

  it('prevents concurrent pipeline executions', async () => {
    const svc = new TestableSyncService();
    let release!: () => void;
    svc.executeSpy.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );

    const first = svc.triggerManualRun();
    await expect(svc.triggerManualRun()).rejects.toThrow(ConflictException);
    release();
    await first;
  });
});
