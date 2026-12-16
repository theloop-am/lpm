import type { BlockedReason, GraphNode, WorkGraph } from './workGraphModel.ts';
import type { WorkItem } from './workItemModel.ts';
import { isResolvedStateGroup } from './workItemModel.ts';

function compareIds(left: string, right: string): number {
  return left.localeCompare(right);
}

function isActionableOpenNode(node: GraphNode): boolean {
  if (node.item.deferred === true) {
    return false;
  }
  return node.stateGroup === 'backlog' || node.stateGroup === 'unstarted';
}

function hasBlockingParent(graph: WorkGraph, node: GraphNode): boolean {
  const visited = new Set<string>([node.item.id]);
  let parentId = node.item.parent;
  while (parentId !== undefined) {
    if (visited.has(parentId)) {
      return false;
    }
    visited.add(parentId);
    const parentNode = graph.nodes.get(parentId);
    if (parentNode === undefined) {
      return false;
    }
    if (parentNode.item.deferred === true || parentNode.stateGroup === 'cancelled') {
      return true;
    }
    parentId = parentNode.item.parent;
  }
  return false;
}

function getUnresolvedBlockers(graph: WorkGraph, node: GraphNode): readonly string[] {
  const unresolved: string[] = [];
  for (const blockerId of node.blockedBy) {
    const blockerNode = graph.nodes.get(blockerId);
    if (blockerNode === undefined || !isResolvedStateGroup(blockerNode.stateGroup)) {
      unresolved.push(blockerId);
    }
  }
  return unresolved;
}

function findReadyItems(graph: WorkGraph): readonly WorkItem[] {
  const ready: WorkItem[] = [];
  for (const node of graph.nodes.values()) {
    const actionable = isActionableOpenNode(node) && !hasBlockingParent(graph, node);
    if (actionable && getUnresolvedBlockers(graph, node).length === 0) {
      ready.push(node.item);
    }
  }
  return ready.sort((left, right) => compareIds(left.id, right.id));
}

function classifyBlockedNode(graph: WorkGraph, node: GraphNode): BlockedReason | undefined {
  if (!isActionableOpenNode(node)) {
    return undefined;
  }
  if (hasBlockingParent(graph, node)) {
    const parentList: string[] = [];
    if (node.item.parent !== undefined) {
      parentList.push(node.item.parent);
    }
    return {
      blockers: parentList,
      id: node.item.id,
      reason: 'deferred_parent',
      state: node.item.state,
      title: node.item.title,
    };
  }
  const unresolved = getUnresolvedBlockers(graph, node);
  if (unresolved.length === 0) {
    return undefined;
  }
  let reason: BlockedReason['reason'] = 'unresolved_blocker';
  if (unresolved.some((blockerId) => !graph.nodes.has(blockerId))) {
    reason = 'missing_blocker';
  }
  return {
    blockers: unresolved,
    id: node.item.id,
    reason,
    state: node.item.state,
    title: node.item.title,
  };
}

function findBlockedItems(graph: WorkGraph): readonly BlockedReason[] {
  const blocked: BlockedReason[] = [];
  for (const node of graph.nodes.values()) {
    const reason = classifyBlockedNode(graph, node);
    if (reason !== undefined) {
      blocked.push(reason);
    }
  }
  return blocked.sort((left, right) => compareIds(left.id, right.id));
}

function detectDependencyCycles(graph: WorkGraph): readonly (readonly string[])[] {
  const cycles: string[][] = [];
  const visitState = new Map<string, 'visiting' | 'visited'>();
  const stack: string[] = [];

  function visitBlocker(blockerId: string): void {
    const nextState = visitState.get(blockerId);
    if (nextState === 'visiting') {
      const cycleStart = stack.indexOf(blockerId);
      if (cycleStart >= 0) {
        cycles.push([...stack.slice(cycleStart), blockerId]);
      }
      return;
    }
    if (nextState === undefined && graph.nodes.has(blockerId)) {
      visit(blockerId);
    }
  }

  function visit(nodeId: string): void {
    visitState.set(nodeId, 'visiting');
    stack.push(nodeId);
    const node = graph.nodes.get(nodeId);
    if (node !== undefined) {
      for (const blockerId of node.blockedBy) {
        visitBlocker(blockerId);
      }
    }
    stack.pop();
    visitState.set(nodeId, 'visited');
  }

  for (const id of [...graph.nodes.keys()].sort(compareIds)) {
    if (!visitState.has(id)) {
      visit(id);
    }
  }
  return cycles;
}

export { detectDependencyCycles, findBlockedItems, findReadyItems };
