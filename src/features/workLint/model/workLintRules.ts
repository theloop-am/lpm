import type { WorkItem } from '@/entities/work/index.ts';
import type { LintDiagnostic, LintProfileConfig, LintRuleId } from './lintRuleModel.ts';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const OM_FQN_RE = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_-]+)+$/;

interface EmitDiagnosticParams {
  readonly diagnostics: LintDiagnostic[];
  readonly hint: string;
  readonly item: WorkItem;
  readonly message: string;
  readonly profile: LintProfileConfig;
  readonly ruleId: LintRuleId;
}

function emitDiagnostic(params: EmitDiagnosticParams): void {
  const severity = params.profile.rules[params.ruleId];
  if (severity === 'off') {
    return;
  }
  params.diagnostics.push({
    hint: params.hint,
    itemId: params.item.id,
    location: params.item.location,
    message: params.message,
    ruleId: params.ruleId,
    severity,
  });
}

function hasSpikeSections(description: string): boolean {
  const lower = description.toLowerCase();
  const hasQuestion = lower.includes('вопрос') || lower.includes('question');
  const hasTimebox = lower.includes('timebox') || lower.includes('таймбокс');
  return hasQuestion && hasTimebox;
}

function lintIdentityAndParent(
  item: WorkItem,
  byId: ReadonlyMap<string, WorkItem>,
  profile: LintProfileConfig,
  diagnostics: LintDiagnostic[],
): void {
  if (!item.hasExplicitId) {
    emitDiagnostic({
      diagnostics,
      hint: 'Add a stable id (e.g. ASTRA-12) so edits never create duplicates on push.',
      item,
      message: 'Work item has no explicit id.',
      profile,
      ruleId: 'missingId',
    });
  }
  if (item.title.length === 0) {
    emitDiagnostic({
      diagnostics,
      hint: 'Provide a clear, actionable title.',
      item,
      message: 'Work item title is empty.',
      profile,
      ruleId: 'emptyTitle',
    });
  }

  const lowerType = item.type.toLowerCase();
  if (item.parent !== undefined) {
    const parentItem = byId.get(item.parent);
    const parentIsSpike = parentItem !== undefined && parentItem.type.toLowerCase() === 'spike';
    if (parentIsSpike && (lowerType === 'task' || lowerType === 'bug')) {
      emitDiagnostic({
        diagnostics,
        hint: 'Place the task under the same Epic and link via relations.implemented_by or blocked_by.',
        item,
        message: `Spike "${parentItem.id}" cannot be the parent of ${item.type} "${item.id}".`,
        profile,
        ruleId: 'spikeParent',
      });
    }
    return;
  }

  const isTopLevel =
    lowerType === 'epic' || lowerType === 'initiative' || lowerType === 'objective';
  if (!isTopLevel) {
    emitDiagnostic({
      diagnostics,
      hint: 'Connect every task or spike to an Epic, Project, Workstream, or Operation.',
      item,
      message: `${item.type} "${item.id}" has no parent vertical.`,
      profile,
      ruleId: 'missingParent',
    });
  }
}

function lintTypeSpecificRules(
  item: WorkItem,
  profile: LintProfileConfig,
  diagnostics: LintDiagnostic[],
): void {
  const lowerType = item.type.toLowerCase();
  if (lowerType === 'task') {
    if (item.estimateMinutes !== undefined && item.estimateMinutes < profile.minTaskMinutes) {
      emitDiagnostic({
        diagnostics,
        hint: 'Batch micro-tasks under 15 minutes instead of creating standalone items.',
        item,
        message: `Task estimate (${String(item.estimateMinutes)}m) is below ${String(profile.minTaskMinutes)}m.`,
        profile,
        ruleId: 'taskAtomicityBounds',
      });
    }
    if (item.estimateMinutes !== undefined && item.estimateMinutes > profile.maxTaskMinutes) {
      emitDiagnostic({
        diagnostics,
        hint: 'Promote this item to an Epic and decompose into atomic tasks.',
        item,
        message: `Task estimate (${String(item.estimateMinutes)}m) exceeds ${String(profile.maxTaskMinutes)}m.`,
        profile,
        ruleId: 'taskAtomicityBounds',
      });
    }
    if (item.priority === 'none') {
      emitDiagnostic({
        diagnostics,
        hint: 'Set priority (low, medium, high) to indicate required cognitive effort.',
        item,
        message: `Task "${item.id}" has no cognitive load / priority set.`,
        profile,
        ruleId: 'cognitiveLoadRequired',
      });
    }
  }

  if (lowerType === 'spike') {
    if (!hasSpikeSections(item.description)) {
      emitDiagnostic({
        diagnostics,
        hint: 'Include **Вопрос** (or Question) and **Timebox** in the Spike body.',
        item,
        message: `Spike "${item.id}" is missing required Question/Timebox sections.`,
        profile,
        ruleId: 'spikeTemplate',
      });
    }
    if (item.estimateMinutes !== undefined && item.estimateMinutes > profile.maxSpikeMinutes) {
      emitDiagnostic({
        diagnostics,
        hint: 'Narrow the Spike to one concrete question answerable within 2-3 hours.',
        item,
        message: `Spike timebox (${String(item.estimateMinutes)}m) exceeds ${String(profile.maxSpikeMinutes)}m.`,
        profile,
        ruleId: 'spikeTimebox',
      });
    }
  }
}

function lintDatesAndMetadata(
  item: WorkItem,
  profile: LintProfileConfig,
  diagnostics: LintDiagnostic[],
): void {
  const startOk = item.startDate === undefined || ISO_DATE_RE.test(item.startDate);
  const dueOk = item.dueDate === undefined || ISO_DATE_RE.test(item.dueDate);
  if (!startOk && item.startDate !== undefined) {
    emitDiagnostic({
      diagnostics,
      hint: 'Use ISO date format YYYY-MM-DD.',
      item,
      message: `Invalid start_date format "${item.startDate}".`,
      profile,
      ruleId: 'invalidDateRange',
    });
  }
  if (!dueOk && item.dueDate !== undefined) {
    emitDiagnostic({
      diagnostics,
      hint: 'Use ISO date format YYYY-MM-DD.',
      item,
      message: `Invalid due_date format "${item.dueDate}".`,
      profile,
      ruleId: 'invalidDateRange',
    });
  }
  if (
    startOk &&
    dueOk &&
    item.startDate !== undefined &&
    item.dueDate !== undefined &&
    item.dueDate < item.startDate
  ) {
    emitDiagnostic({
      diagnostics,
      hint: 'Ensure due_date is on or after start_date.',
      item,
      message: `due_date (${item.dueDate}) is earlier than start_date (${item.startDate}).`,
      profile,
      ruleId: 'invalidDateRange',
    });
  }

  const omFqn = item.properties.om_fqn;
  if (typeof omFqn === 'string' && omFqn.trim().length > 0 && !OM_FQN_RE.test(omFqn.trim())) {
    emitDiagnostic({
      diagnostics,
      hint: 'Use a dotted OpenMetadata FQN like ProjectManagement.WorkItemType.Spike.',
      item,
      message: `Invalid OpenMetadata FQN "${omFqn}".`,
      profile,
      ruleId: 'omFqnFormat',
    });
  }
}

export { emitDiagnostic, lintDatesAndMetadata, lintIdentityAndParent, lintTypeSpecificRules };
