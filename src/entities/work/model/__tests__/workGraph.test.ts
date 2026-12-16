import { describe, expect, it } from 'bun:test';
import { buildWorkGraph } from '../workGraphBuilder.ts';
import { renderMermaidGraph } from '../workGraphMermaid.ts';
import { detectDependencyCycles, findBlockedItems, findReadyItems } from '../workGraphReadiness.ts';
import {
  buildForest,
  findDownstreamImpact,
  findNeighborhood,
  findOrphans,
} from '../workGraphTraversal.ts';
import type { LoadedWorkspace, StateDefinition, WorkItem } from '../workItemModel.ts';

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
    location: { filePath: 'work/workitems.yaml', line: 1 },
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
  const states = new Map<string, StateDefinition>([
    ['Backlog', { group: 'backlog', name: 'Backlog' }],
    ['Ready', { group: 'unstarted', name: 'Ready' }],
    ['In Progress', { group: 'started', name: 'In Progress' }],
    ['Done', { group: 'completed', name: 'Done' }],
    ['Cancelled', { group: 'cancelled', name: 'Cancelled' }],
  ]);
  return {
    config: { profile: 'biz', projectKey: 'TST', projectName: 'Test', workspace: 'test' },
    items,
    rootDir: '/tmp/test',
    states,
  };
}

describe('workGraph', () => {
  it('computes ready and blocked items accurately', () => {
    const workspace = makeWorkspace([
      makeItem({ id: 'E1', state: 'In Progress', type: 'Epic' }),
      makeItem({ id: 'S1', parent: 'E1', state: 'Ready', type: 'Spike' }),
      makeItem({
        dependencies: {
          blockedBy: ['S1'],
          blocking: [],
          finishesAfter: [],
          finishesBefore: [],
          startsAfter: [],
          startsBefore: [],
        },
        id: 'T1',
        parent: 'E1',
        state: 'Backlog',
        type: 'Task',
      }),
    ]);

    const graph = buildWorkGraph(workspace);
    const ready = findReadyItems(graph);
    const blocked = findBlockedItems(graph);

    expect(ready.map((item) => item.id)).toEqual(['S1']);
    expect(blocked.map((entry) => entry.id)).toEqual(['T1']);
    expect(blocked[0]?.reason).toBe('unresolved_blocker');
  });

  it('hides children of deferred parent from ready', () => {
    const workspace = makeWorkspace([
      makeItem({ deferred: true, id: 'E1', state: 'Ready', type: 'Epic' }),
      makeItem({ id: 'T1', parent: 'E1', state: 'Ready', type: 'Task' }),
    ]);

    const graph = buildWorkGraph(workspace);
    expect(findReadyItems(graph)).toHaveLength(0);
    const blocked = findBlockedItems(graph);
    expect(blocked[0]?.reason).toBe('deferred_parent');
  });

  it('detects dependency cycles, downstream impact, neighborhood, forest, orphans, and mermaid', () => {
    const workspace = makeWorkspace([
      makeItem({ id: 'E1', state: 'In Progress', type: 'Epic' }),
      makeItem({
        dependencies: {
          blockedBy: ['B'],
          blocking: [],
          finishesAfter: [],
          finishesBefore: [],
          startsAfter: [],
          startsBefore: [],
        },
        id: 'A',
        parent: 'E1',
        state: 'Ready',
        type: 'Task',
      }),
      makeItem({
        dependencies: {
          blockedBy: ['A'],
          blocking: [],
          finishesAfter: [],
          finishesBefore: [],
          startsAfter: [],
          startsBefore: [],
        },
        id: 'B',
        state: 'Ready',
        type: 'Task',
      }),
    ]);

    const graph = buildWorkGraph(workspace);
    expect(detectDependencyCycles(graph).length).toBeGreaterThan(0);
    expect(findDownstreamImpact(graph, 'A').map((item) => item.id)).toEqual(['B']);
    expect(findNeighborhood(graph, 'A', 1).nodes.map((item) => item.id)).toEqual(['A', 'B', 'E1']);
    expect(buildForest(graph, 'E1')[0]?.children.map((child) => child.id)).toEqual(['A']);
    expect(findOrphans(graph).unparentedTasks.map((item) => item.id)).toEqual(['B']);
    expect(renderMermaidGraph(graph, 'E1')).toContain('flowchart LR');
  });
});
