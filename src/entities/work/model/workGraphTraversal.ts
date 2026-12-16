import { LpmError } from '@/shared/lib/errors/index.ts';
import type {
  GraphEdge,
  NeighborhoodResult,
  OrphanReport,
  TreeNode,
  WorkGraph,
} from './workGraphModel.ts';
import { detectDependencyCycles } from './workGraphReadiness.ts';
import type { WorkItem } from './workItemModel.ts';

function compareIds(left: string, right: string): number {
  return left.localeCompare(right);
}

function buildTreeFromRoot(
  graph: WorkGraph,
  rootId: string,
  visited: Set<string>,
): TreeNode | undefined {
  if (visited.has(rootId)) {
    return undefined;
  }
  const node = graph.nodes.get(rootId);
  if (node === undefined) {
    return undefined;
  }
  visited.add(rootId);
  const children: TreeNode[] = [];
  for (const childId of node.children) {
    const childTree = buildTreeFromRoot(graph, childId, visited);
    if (childTree !== undefined) {
      children.push(childTree);
    }
  }
  return {
    children,
    id: node.item.id,
    state: node.item.state,
    title: node.item.title,
    type: node.item.type,
  };
}

function buildForest(graph: WorkGraph, rootId?: string): readonly TreeNode[] {
  if (rootId !== undefined) {
    const rootTree = buildTreeFromRoot(graph, rootId, new Set());
    if (rootTree === undefined) {
      throw new LpmError({
        code: 'NOT_FOUND',
        message: `Work item not found in graph: ${rootId}`,
      });
    }
    return [rootTree];
  }
  const roots: TreeNode[] = [];
  for (const id of [...graph.nodes.keys()].sort(compareIds)) {
    const node = graph.nodes.get(id);
    if (node !== undefined) {
      const parentExists = node.item.parent !== undefined && graph.nodes.has(node.item.parent);
      if (!parentExists) {
        const tree = buildTreeFromRoot(graph, id, new Set());
        if (tree !== undefined) {
          roots.push(tree);
        }
      }
    }
  }
  return roots;
}

function buildUndirectedAdjacency(graph: WorkGraph): ReadonlyMap<string, ReadonlySet<string>> {
  const adjacency = new Map<string, Set<string>>();
  for (const id of graph.nodes.keys()) {
    adjacency.set(id, new Set());
  }
  for (const edge of graph.edges) {
    const fromSet = adjacency.get(edge.from);
    if (fromSet !== undefined && graph.nodes.has(edge.to)) {
      fromSet.add(edge.to);
    }
    const toSet = adjacency.get(edge.to);
    if (toSet !== undefined && graph.nodes.has(edge.from)) {
      toSet.add(edge.from);
    }
  }
  return adjacency;
}

function collectSortedNodes(graph: WorkGraph, ids: ReadonlySet<string>): readonly WorkItem[] {
  const nodes: WorkItem[] = [];
  for (const id of [...ids].sort(compareIds)) {
    const node = graph.nodes.get(id);
    if (node !== undefined) {
      nodes.push(node.item);
    }
  }
  return nodes;
}

function enqueueUnvisited(
  neighbors: ReadonlySet<string>,
  nextDist: number,
  visited: Set<string>,
  queue: Array<{ readonly id: string; readonly dist: number }>,
): void {
  for (const neighborId of neighbors) {
    if (!visited.has(neighborId)) {
      visited.add(neighborId);
      queue.push({ dist: nextDist, id: neighborId });
    }
  }
}

function findNeighborhood(graph: WorkGraph, centerId: string, depth: number): NeighborhoodResult {
  if (!graph.nodes.has(centerId)) {
    throw new LpmError({
      code: 'NOT_FOUND',
      message: `Work item not found in graph: ${centerId}`,
    });
  }
  const adjacency = buildUndirectedAdjacency(graph);
  const visited = new Set<string>([centerId]);
  const queue: Array<{ readonly id: string; readonly dist: number }> = [{ dist: 0, id: centerId }];

  while (queue.length > 0) {
    const current = queue.shift();
    if (current !== undefined && current.dist < depth) {
      const neighbors = adjacency.get(current.id) ?? new Set<string>();
      enqueueUnvisited(neighbors, current.dist + 1, visited, queue);
    }
  }

  const nodes = collectSortedNodes(graph, visited);
  const edges: GraphEdge[] = graph.edges.filter(
    (edge) => visited.has(edge.from) && visited.has(edge.to),
  );
  return { centerId, depth, edges, nodes };
}

function collectDirectDownstream(graph: WorkGraph, currentId: string): ReadonlySet<string> {
  const node = graph.nodes.get(currentId);
  if (node === undefined) {
    return new Set();
  }
  const downstream = new Set<string>([...node.blocking, ...node.children]);
  for (const edge of graph.edges) {
    if (edge.to === currentId && edge.kind === 'relation') {
      downstream.add(edge.from);
    }
  }
  return downstream;
}

function findDownstreamImpact(graph: WorkGraph, sourceId: string): readonly WorkItem[] {
  if (!graph.nodes.has(sourceId)) {
    throw new LpmError({
      code: 'NOT_FOUND',
      message: `Work item not found in graph: ${sourceId}`,
    });
  }
  const impacted = new Set<string>();
  const queue: string[] = [sourceId];

  while (queue.length > 0) {
    const currentId = queue.shift();
    if (currentId !== undefined) {
      for (const nextId of collectDirectDownstream(graph, currentId)) {
        if (nextId !== sourceId && !impacted.has(nextId) && graph.nodes.has(nextId)) {
          impacted.add(nextId);
          queue.push(nextId);
        }
      }
    }
  }

  const result: WorkItem[] = [];
  for (const id of [...impacted].sort(compareIds)) {
    const node = graph.nodes.get(id);
    if (node !== undefined) {
      result.push(node.item);
    }
  }
  return result;
}

function findOrphans(graph: WorkGraph): OrphanReport {
  const unparentedTasks: WorkItem[] = [];
  for (const node of graph.nodes.values()) {
    const lowerType = node.item.type.toLowerCase();
    const isTopLevel =
      lowerType === 'epic' || lowerType === 'initiative' || lowerType === 'objective';
    if (!isTopLevel && node.item.parent === undefined) {
      unparentedTasks.push(node.item);
    }
  }
  unparentedTasks.sort((left, right) => compareIds(left.id, right.id));
  return {
    cycles: detectDependencyCycles(graph),
    danglingReferences: graph.missingReferences,
    unparentedTasks,
  };
}

export { buildForest, findDownstreamImpact, findNeighborhood, findOrphans };
