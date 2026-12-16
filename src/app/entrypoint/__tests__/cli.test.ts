import { describe, expect, it } from 'bun:test';
import { join } from 'node:path';
import { runCli } from '../main.ts';

const SAMPLE_DIR = join(import.meta.dir, '../../../../examples/sample-project');

function captureRun(argv: readonly string[]): {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
} {
  let stdout = '';
  let stderr = '';
  const exitCode = runCli(argv, {
    writeErr: (text) => {
      stderr += text;
    },
    writeOut: (text) => {
      stdout += text;
    },
  });
  return { exitCode, stderr, stdout };
}

describe('lpm CLI', () => {
  it('passes lint on sample project under biz profile', () => {
    const res = captureRun(['lint', SAMPLE_DIR, '--profile', 'biz']);
    expect(res.exitCode).toBe(0);
    expect(res.stdout).toContain('0 error(s)');
  });

  it('returns ready items and downstream impact on sample project', () => {
    const readyRes = captureRun(['graph', 'ready', SAMPLE_DIR]);
    expect(readyRes.exitCode).toBe(0);
    expect(readyRes.stdout).toContain('ASTRA-11');
    expect(readyRes.stdout).not.toContain('ASTRA-12');

    const impactRes = captureRun(['graph', 'impact', SAMPLE_DIR, '--id', 'ASTRA-11']);
    expect(impactRes.exitCode).toBe(0);
    expect(impactRes.stdout).toContain('ASTRA-12');
    expect(impactRes.stdout).toContain('ASTRA-13');
  });
});
