import type { GraphEdge, GraphNode, WorkGraph } from './workGraphModel.ts';
import type { LoadedWorkspace, WorkItem } from './workItemModel.ts';
import { resolveStateGroup } from './workItemModel.ts';

interface MutableNodeData {
  readonly blockedBy: Set<string>;
  readonly blocking: Set<string>;
  readonly children: Set<string>;
  readonly item: WorkItem;
  readonly relations: GraphEdge[];
}

interface EdgeCollector {
  readonly edges: GraphEdge[];
  readonly missingReferences: GraphEdge[];
  readonly mutableNodes: ReadonlyMap<string, MutableNodeData>;
}

function compareIds(left: string, right: string): number {
  return left.localeCompare(right);
}

function wireParentEdge(item: WorkItem, collector: EdgeCollector): void {
  if (item.parent === undefined) {
    return;
  }
  const parentEdge: GraphEdge = {
    from: item.id,
    kind: 'parent',
    label: 'parent',
    to: item.parent,
  };
  collector.edges.push(parentEdge);
  const parentNode = collector.mutableNodes.get(item.parent);
  if (parentNode === undefined) {
    collector.missingReferences.push(parentEdge);
    return;
  }
  parentNode.children.add(item.id);
}

function wireDependencyEdges(
  item: WorkItem,
  current: MutableNodeData,
  collector: EdgeCollector,
): void {
  for (const blockerId of item.dependencies.blockedBy) {
    const edge: GraphEdge = {
      from: item.id,
      kind: 'blocked_by',
      label: 'blocked_by',
      to: blockerId,
    };
    collector.edges.push(edge);
    current.blockedBy.add(blockerId);
    const blockerNode = collector.mutableNodes.get(blockerId);
    if (blockerNode === undefined) {
      collector.missingReferences.push(edge);
    } else {
      blockerNode.blocking.add(item.id);
    }
  }

  for (const blockedTargetId of item.dependencies.blocking) {
    const edge: GraphEdge = {
      from: blockedTargetId,
      kind: 'blocked_by',
      label: 'blocked_by',
      to: item.id,
    };
    collector.edges.push(edge);
    current.blocking.add(blockedTargetId);
    const targetNode = collector.mutableNodes.get(blockedTargetId);
    if (targetNode === undefined) {
      collector.missingReferences.push(edge);
    } else {
      targetNode.blockedBy.add(item.id);
    }
  }
}

function wireRelationEdges(
  item: WorkItem,
  current: MutableNodeData,
  collector: EdgeCollector,
): void {
  for (const [relationName, targets] of Object.entries(item.relations)) {
    for (const targetId of targets) {
      const edge: GraphEdge = {
        from: item.id,
        kind: 'relation',
        label: relationName,
        to: targetId,
      };
      collector.edges.push(edge);
      current.relations.push(edge);
      if (!collector.mutableNodes.has(targetId)) {
        collector.missingReferences.push(edge);
      }
    }
  }
}

function buildWorkGraph(workspace: LoadedWorkspace): WorkGraph {
  const mutableNodes = new Map<string, MutableNodeData>();
  for (const item of workspace.items) {
    mutableNodes.set(item.id, {
      blockedBy: new Set(),
      blocking: new Set(),
      children: new Set(),
      item,
      relations: [],
    });
  }

  const collector: EdgeCollector = {
    edges: [],
    missingReferences: [],
    mutableNodes,
  };

  for (const item of workspace.items) {
    const current = mutableNodes.get(item.id);
    if (current !== undefined) {
      wireParentEdge(item, collector);
      wireDependencyEdges(item, current, collector);
      wireRelationEdges(item, current, collector);
    }
  }

  const nodes = new Map<string, GraphNode>();
  for (const [id, data] of mutableNodes.entries()) {
    nodes.set(id, {
      blockedBy: [...data.blockedBy].sort(compareIds),
      blocking: [...data.blocking].sort(compareIds),
      children: [...data.children].sort(compareIds),
      item: data.item,
      relations: data.relations,
      stateGroup: resolveStateGroup(data.item.state, workspace.states),
    });
  }

  return {
    edges: collector.edges,
    missingReferences: collector.missingReferences,
    nodes,
  };
}

export { buildWorkGraph };
