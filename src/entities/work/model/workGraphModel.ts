import type { StateGroup, WorkItem } from './workItemModel.ts';

type GraphEdgeKind = 'parent' | 'blocked_by' | 'relation';

interface GraphEdge {
  readonly from: string;
  readonly kind: GraphEdgeKind;
  readonly label: string;
  readonly to: string;
}

interface GraphNode {
  readonly blockedBy: readonly string[];
  readonly blocking: readonly string[];
  readonly children: readonly string[];
  readonly item: WorkItem;
  readonly relations: readonly GraphEdge[];
  readonly stateGroup: StateGroup;
}

interface WorkGraph {
  readonly edges: readonly GraphEdge[];
  readonly missingReferences: readonly GraphEdge[];
  readonly nodes: ReadonlyMap<string, GraphNode>;
}

interface BlockedReason {
  readonly blockers: readonly string[];
  readonly id: string;
  readonly reason: 'unresolved_blocker' | 'missing_blocker' | 'deferred_parent';
  readonly state: string;
  readonly title: string;
}

interface TreeNode {
  readonly children: readonly TreeNode[];
  readonly id: string;
  readonly state: string;
  readonly title: string;
  readonly type: string;
}

interface NeighborhoodResult {
  readonly centerId: string;
  readonly depth: number;
  readonly edges: readonly GraphEdge[];
  readonly nodes: readonly WorkItem[];
}

interface OrphanReport {
  readonly cycles: readonly (readonly string[])[];
  readonly danglingReferences: readonly GraphEdge[];
  readonly unparentedTasks: readonly WorkItem[];
}

export type {
  BlockedReason,
  GraphEdge,
  GraphEdgeKind,
  GraphNode,
  NeighborhoodResult,
  OrphanReport,
  TreeNode,
  WorkGraph,
};
