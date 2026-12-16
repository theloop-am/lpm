import type { GraphEdge, WorkGraph } from './workGraphModel.ts';
import { findDownstreamImpact } from './workGraphTraversal.ts';

function compareIds(left: string, right: string): number {
  return left.localeCompare(right);
}

function sanitizeMermaidId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_]/g, '_');
}

function escapeMermaidLabel(text: string): string {
  return text.replace(/"/g, "'").replace(/\n/g, ' ');
}

function collectIncludedIds(graph: WorkGraph, rootId?: string): ReadonlySet<string> {
  const includedIds = new Set<string>();
  if (rootId !== undefined && graph.nodes.has(rootId)) {
    includedIds.add(rootId);
    for (const item of findDownstreamImpact(graph, rootId)) {
      includedIds.add(item.id);
    }
    return includedIds;
  }
  for (const id of graph.nodes.keys()) {
    includedIds.add(id);
  }
  return includedIds;
}

function formatMermaidEdge(edge: GraphEdge): string {
  const fromId = sanitizeMermaidId(edge.from);
  const toId = sanitizeMermaidId(edge.to);
  if (edge.kind === 'parent') {
    return `  ${toId} -->|parent| ${fromId}`;
  }
  if (edge.kind === 'blocked_by') {
    return `  ${toId} -.->|blocks| ${fromId}`;
  }
  return `  ${fromId} -.->|${escapeMermaidLabel(edge.label)}| ${toId}`;
}

function renderMermaidGraph(graph: WorkGraph, rootId?: string): string {
  const includedIds = collectIncludedIds(graph, rootId);
  const lines: string[] = ['flowchart LR'];

  for (const id of [...includedIds].sort(compareIds)) {
    const node = graph.nodes.get(id);
    if (node !== undefined) {
      const safeId = sanitizeMermaidId(id);
      const label = escapeMermaidLabel(
        `${id}: ${node.item.title} [${node.item.type} · ${node.item.state}]`,
      );
      lines.push(`  ${safeId}["${label}"]`);
    }
  }

  for (const edge of graph.edges) {
    if (includedIds.has(edge.from) && includedIds.has(edge.to)) {
      lines.push(formatMermaidEdge(edge));
    }
  }
  return lines.join('\n');
}

export { renderMermaidGraph };
