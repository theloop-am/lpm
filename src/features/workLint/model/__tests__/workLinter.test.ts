import { describe, expect, it } from 'bun:test';
import type { LoadedWorkspace, WorkItem } from '@/entities/work/index.ts';
import { formatLintReport, lintWorkspace } from '../workLinter.ts';

function makeItem(overrides: Partial<WorkItem> & { readonly id: string }): WorkItem {
  return {
    assignees: [],
    dependencies: {
      blockedBy: [],
      blocking: [],
      finishesAfter: [],
      finishesBefore: [],
      startsAfter: [],
      startsBefore: [],
    },
    description: '',
    hasExplicitId: true,
    labels: [],
    location: { filePath: 'work/workitems.yaml', line: 10 },
    priority: 'medium',
    properties: {},
    relations: {},
    state: 'Ready',
    title: `Title ${overrides.id}`,
    type: 'Task',
    ...overrides,
  };
}

function makeWorkspace(items: readonly WorkItem[]): LoadedWorkspace {
  return {
    config: { profile: 'biz', projectKey: 'TST', projectName: 'Test', workspace: 'test' },
    items,
    rootDir: '/tmp/test',
    states: new Map(),
  };
}

describe('workLinter', () => {
  it('enforces LOOP Spike-not-parent and atomicity rules in biz profile', () => {
    const workspace = makeWorkspace([
      makeItem({ id: 'E1', type: 'Epic' }),
      makeItem({
        description: 'No template sections',
        estimateMinutes: 240,
        id: 'S1',
        parent: 'E1',
        type: 'Spike',
      }),
      makeItem({
        estimateMinutes: 300,
        id: 'T1',
        parent: 'S1',
        type: 'Task',
      }),
    ]);

    const bizReport = lintWorkspace(workspace, 'biz');
    const ruleIds = bizReport.diagnostics.map((diag) => diag.ruleId);

    expect(ruleIds).toContain('spikeParent');
    expect(ruleIds).toContain('taskAtomicityBounds');
    expect(ruleIds).toContain('spikeTemplate');
    expect(ruleIds).toContain('spikeTimebox');
    expect(bizReport.errorCount).toBeGreaterThanOrEqual(4);
    expect(formatLintReport(bizReport)).toContain('work/workitems.yaml:10');
  });

  it('relaxes human 3h atomicity in dev profile while keeping Spike-not-parent as error', () => {
    const workspace = makeWorkspace([
      makeItem({ id: 'E1', type: 'Epic' }),
      makeItem({
        description: '**Вопрос:** test\n**Timebox:** 2h',
        id: 'S1',
        parent: 'E1',
        type: 'Spike',
      }),
      makeItem({
        estimateMinutes: 300,
        id: 'T1',
        parent: 'S1',
        type: 'Task',
      }),
    ]);

    const devReport = lintWorkspace(workspace, 'dev');
    const ruleIds = devReport.diagnostics.map((diag) => diag.ruleId);

    expect(ruleIds).toContain('spikeParent');
    expect(ruleIds).not.toContain('taskAtomicityBounds');
  });
});
