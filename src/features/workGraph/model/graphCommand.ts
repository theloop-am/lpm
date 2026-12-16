import type { LoadedWorkspace, TreeNode, WorkGraph } from '@/entities/work/index.ts';
import {
  buildForest,
  buildWorkGraph,
  findBlockedItems,
  findDownstreamImpact,
  findNeighborhood,
  findOrphans,
  findReadyItems,
  renderMermaidGraph,
} from '@/entities/work/index.ts';
import { LpmError } from '@/shared/lib/errors/index.ts';

type GraphSubcommand =
  'ready' | 'blocked' | 'tree' | 'neighborhood' | 'impact' | 'orphans' | 'mermaid';

interface GraphCommandOptions {
  readonly asJson: boolean;
  readonly depth?: number;
  readonly itemId?: string;
  readonly subcommand: GraphSubcommand;
  readonly workspace: LoadedWorkspace;
}

function renderTreeLines(nodes: readonly TreeNode[], prefix: string, out: string[]): void {
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    if (node !== undefined) {
      const isLast = index === nodes.length - 1;
      let connector = '├── ';
      let childPrefix = `${prefix}│   `;
      if (isLast) {
        connector = '└── ';
        childPrefix = `${prefix}    `;
      }
      out.push(`${prefix}${connector}${node.id} [${node.type} · ${node.state}] ${node.title}`);
      renderTreeLines(node.children, childPrefix, out);
    }
  }
}

function formatReady(graph: WorkGraph, asJson: boolean): string {
  const ready = findReadyItems(graph);
  if (asJson) {
    return JSON.stringify(ready, null, 2);
  }
  if (ready.length === 0) {
    return 'No ready work items.';
  }
  return ready.map((item) => `${item.id} [${item.type} · ${item.state}] ${item.title}`).join('\n');
}

function formatBlocked(graph: WorkGraph, asJson: boolean): string {
  const blocked = findBlockedItems(graph);
  if (asJson) {
    return JSON.stringify(blocked, null, 2);
  }
  if (blocked.length === 0) {
    return 'No blocked work items.';
  }
  return blocked
    .map(
      (entry) =>
        `${entry.id} [${entry.state}] ${entry.title} — ${entry.reason}: ${entry.blockers.join(', ')}`,
    )
    .join('\n');
}

function formatTree(graph: WorkGraph, rootId: string | undefined, asJson: boolean): string {
  const forest = buildForest(graph, rootId);
  if (asJson) {
    return JSON.stringify(forest, null, 2);
  }
  const lines: string[] = [];
  for (const root of forest) {
    lines.push(`${root.id} [${root.type} · ${root.state}] ${root.title}`);
    renderTreeLines(root.children, '', lines);
  }
  return lines.join('\n');
}

function formatNeighborhood(graph: WorkGraph, options: GraphCommandOptions): string {
  if (options.itemId === undefined) {
    throw new LpmError({
      code: 'INVALID_ARGS',
      message: 'graph neighborhood requires --id <ITEM_ID>.',
    });
  }
  const depth = options.depth ?? 2;
  const result = findNeighborhood(graph, options.itemId, depth);
  if (options.asJson) {
    return JSON.stringify(result, null, 2);
  }
  const lines: string[] = [
    `Neighborhood of ${result.centerId} (depth ${String(result.depth)}):`,
    ...result.nodes.map((item) => `  - ${item.id} [${item.type} · ${item.state}] ${item.title}`),
  ];
  if (result.edges.length > 0) {
    lines.push('Edges:');
    for (const edge of result.edges) {
      lines.push(`  - ${edge.from} --(${edge.label})--> ${edge.to}`);
    }
  }
  return lines.join('\n');
}

function formatImpact(graph: WorkGraph, options: GraphCommandOptions): string {
  if (options.itemId === undefined) {
    throw new LpmError({
      code: 'INVALID_ARGS',
      message: 'graph impact requires --id <ITEM_ID>.',
    });
  }
  const impacted = findDownstreamImpact(graph, options.itemId);
  if (options.asJson) {
    return JSON.stringify(impacted, null, 2);
  }
  if (impacted.length === 0) {
    return `No downstream work items impacted by ${options.itemId}.`;
  }
  return impacted
    .map((item) => `${item.id} [${item.type} · ${item.state}] ${item.title}`)
    .join('\n');
}

function formatOrphans(graph: WorkGraph, asJson: boolean): string {
  const report = findOrphans(graph);
  if (asJson) {
    return JSON.stringify(report, null, 2);
  }
  const lines: string[] = [`Unparented items: ${String(report.unparentedTasks.length)}`];
  for (const item of report.unparentedTasks) {
    lines.push(`  - ${item.id} [${item.type}] ${item.title}`);
  }
  lines.push(`Dangling references: ${String(report.danglingReferences.length)}`);
  for (const ref of report.danglingReferences) {
    lines.push(`  - ${ref.from} --(${ref.label})--> ${ref.to}`);
  }
  lines.push(`Dependency cycles: ${String(report.cycles.length)}`);
  for (const cycle of report.cycles) {
    lines.push(`  - ${cycle.join(' -> ')}`);
  }
  return lines.join('\n');
}

function runGraphCommand(options: GraphCommandOptions): string {
  const graph = buildWorkGraph(options.workspace);
  switch (options.subcommand) {
    case 'ready':
      return formatReady(graph, options.asJson);
    case 'blocked':
      return formatBlocked(graph, options.asJson);
    case 'tree':
      return formatTree(graph, options.itemId, options.asJson);
    case 'neighborhood':
      return formatNeighborhood(graph, options);
    case 'impact':
      return formatImpact(graph, options);
    case 'orphans':
      return formatOrphans(graph, options.asJson);
    case 'mermaid':
      return renderMermaidGraph(graph, options.itemId);
    default: {
      const exhaustive: never = options.subcommand;
      throw new LpmError({
        code: 'INVALID_ARGS',
        message: `Unknown graph subcommand: ${String(exhaustive)}`,
      });
    }
  }
}

export type { GraphCommandOptions, GraphSubcommand };
export { runGraphCommand };
