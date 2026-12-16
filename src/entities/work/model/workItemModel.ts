type WorkPriority = 'urgent' | 'high' | 'medium' | 'low' | 'none';

type StateGroup = 'backlog' | 'unstarted' | 'started' | 'completed' | 'cancelled';

type LintProfileName = 'biz' | 'dev';

interface WorkDependencies {
  readonly blockedBy: readonly string[];
  readonly blocking: readonly string[];
  readonly finishesAfter: readonly string[];
  readonly finishesBefore: readonly string[];
  readonly startsAfter: readonly string[];
  readonly startsBefore: readonly string[];
}

interface SourceLocation {
  readonly filePath: string;
  readonly line: number;
}

interface WorkItem {
  readonly assignees: readonly string[];
  readonly deferred?: boolean;
  readonly dependencies: WorkDependencies;
  readonly description: string;
  readonly dueDate?: string;
  readonly estimateMinutes?: number;
  readonly hasExplicitId: boolean;
  readonly id: string;
  readonly labels: readonly string[];
  readonly location: SourceLocation;
  readonly parent?: string;
  readonly priority: WorkPriority;
  readonly properties: Readonly<Record<string, unknown>>;
  readonly relations: Readonly<Record<string, readonly string[]>>;
  readonly startDate?: string;
  readonly state: string;
  readonly title: string;
  readonly type: string;
}

interface StateDefinition {
  readonly group: StateGroup;
  readonly name: string;
}

interface ProjectConfig {
  readonly profile: LintProfileName;
  readonly projectKey: string;
  readonly projectName: string;
  readonly workspace: string;
}

interface LoadedWorkspace {
  readonly config: ProjectConfig;
  readonly items: readonly WorkItem[];
  readonly rootDir: string;
  readonly states: ReadonlyMap<string, StateDefinition>;
}

const DEFAULT_STATE_GROUPS: Readonly<Record<string, StateGroup>> = {
  backlog: 'backlog',
  canceled: 'cancelled',
  cancelled: 'cancelled',
  closed: 'completed',
  completed: 'completed',
  done: 'completed',
  icebox: 'backlog',
  'in progress': 'started',
  'in review': 'started',
  ready: 'unstarted',
  started: 'started',
  testing: 'started',
  todo: 'unstarted',
  unstarted: 'unstarted',
};

function resolveStateGroup(
  stateName: string,
  states: ReadonlyMap<string, StateDefinition>,
): StateGroup {
  const direct = states.get(stateName);
  if (direct !== undefined) {
    return direct.group;
  }
  const normalized = stateName.trim().toLowerCase();
  for (const [key, def] of states.entries()) {
    if (key.trim().toLowerCase() === normalized) {
      return def.group;
    }
  }
  const fallback = DEFAULT_STATE_GROUPS[normalized];
  if (fallback !== undefined) {
    return fallback;
  }
  return 'unstarted';
}

function isResolvedStateGroup(group: StateGroup): boolean {
  return group === 'completed' || group === 'cancelled';
}

export type {
  LintProfileName,
  LoadedWorkspace,
  ProjectConfig,
  SourceLocation,
  StateDefinition,
  StateGroup,
  WorkDependencies,
  WorkItem,
  WorkPriority,
};
export { isResolvedStateGroup, resolveStateGroup };
