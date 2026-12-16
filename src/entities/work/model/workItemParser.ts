import type { StateGroup, WorkDependencies, WorkItem, WorkPriority } from './workItemModel.ts';

const DURATION_RE = /^(\d+(?:\.\d+)?)\s*(m|min|mins|h|hr|hrs)$/i;

interface ParseItemContext {
  readonly fallbackIndex: number;
  readonly filePath: string;
  readonly line: number;
  readonly raw: Record<string, unknown>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  if (isRecord(value)) {
    return value;
  }
  return {};
}

function readOptionalString(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length > 0) {
      return trimmed;
    }
  }
  return undefined;
}

function readStringArray(value: unknown): readonly string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const out: string[] = [];
  for (const entry of value) {
    const text = readOptionalString(entry);
    if (text !== undefined) {
      out.push(text);
    }
  }
  return out;
}

function parseEstimateMinutes(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return value;
  }
  if (typeof value !== 'string') {
    return undefined;
  }
  const match = DURATION_RE.exec(value.trim());
  if (match === null) {
    return undefined;
  }
  const [, amountText, unitText] = match;
  if (amountText === undefined || unitText === undefined) {
    return undefined;
  }
  const amount = Number.parseFloat(amountText);
  if (unitText.toLowerCase().startsWith('h')) {
    return Math.round(amount * 60);
  }
  return Math.round(amount);
}

function parsePriority(value: unknown): WorkPriority {
  if (typeof value !== 'string') {
    return 'none';
  }
  switch (value.trim().toLowerCase()) {
    case 'urgent':
      return 'urgent';
    case 'high':
      return 'high';
    case 'medium':
      return 'medium';
    case 'low':
      return 'low';
    default:
      return 'none';
  }
}

function parseStateGroup(value: unknown): StateGroup {
  if (typeof value !== 'string') {
    return 'unstarted';
  }
  switch (value.trim().toLowerCase()) {
    case 'backlog':
      return 'backlog';
    case 'unstarted':
      return 'unstarted';
    case 'started':
      return 'started';
    case 'completed':
      return 'completed';
    case 'cancelled':
      return 'cancelled';
    default:
      return 'unstarted';
  }
}

function parseTypeName(value: unknown): string {
  const direct = readOptionalString(value);
  if (direct !== undefined) {
    return direct;
  }
  if (isRecord(value)) {
    const nested = readOptionalString(value.name);
    if (nested !== undefined) {
      return nested;
    }
  }
  return 'Task';
}

function parseDependencies(raw: Record<string, unknown>): WorkDependencies {
  const depBlock = asRecord(raw.dependencies);
  return {
    blockedBy: [...readStringArray(depBlock.blocked_by), ...readStringArray(raw.blocked_by)],
    blocking: [...readStringArray(depBlock.blocking), ...readStringArray(raw.blocking)],
    finishesAfter: readStringArray(depBlock.finishes_after),
    finishesBefore: readStringArray(depBlock.finishes_before),
    startsAfter: readStringArray(depBlock.starts_after),
    startsBefore: readStringArray(depBlock.starts_before),
  };
}

function parseRelations(raw: Record<string, unknown>): Readonly<Record<string, readonly string[]>> {
  const result: Record<string, readonly string[]> = {};
  if (isRecord(raw.relations)) {
    for (const [key, value] of Object.entries(raw.relations)) {
      const ids = readStringArray(value);
      if (ids.length > 0) {
        result[key] = ids;
      }
    }
  }
  const legacyRelates = readStringArray(raw.relates_to);
  if (legacyRelates.length > 0) {
    result.relates_to = [...(result.relates_to ?? []), ...legacyRelates];
  }
  const legacyDuplicate = readStringArray(raw.duplicate_of);
  if (legacyDuplicate.length > 0) {
    result.duplicate = [...(result.duplicate ?? []), ...legacyDuplicate];
  }
  return result;
}

function resolveEstimate(
  raw: Record<string, unknown>,
  properties: Readonly<Record<string, unknown>>,
): number | undefined {
  const fromField = parseEstimateMinutes(raw.estimate);
  if (fromField !== undefined) {
    return fromField;
  }
  const fromProp = parseEstimateMinutes(properties.estimate);
  if (fromProp !== undefined) {
    return fromProp;
  }
  const timeboxHours = properties.timebox_hours;
  if (typeof timeboxHours === 'number' && Number.isFinite(timeboxHours)) {
    return Math.round(timeboxHours * 60);
  }
  return undefined;
}

interface OptionalWorkFields {
  deferred?: boolean;
  dueDate?: string;
  estimateMinutes?: number;
  parent?: string;
  startDate?: string;
}

function buildOptionalFields(
  raw: Record<string, unknown>,
  properties: Readonly<Record<string, unknown>>,
): OptionalWorkFields {
  const fields: OptionalWorkFields = {};
  const parent = readOptionalString(raw.parent);
  const startDate = readOptionalString(raw.start_date);
  const dueDate = readOptionalString(raw.due_date);
  const estimateMinutes = resolveEstimate(raw, properties);

  if (parent !== undefined) {
    fields.parent = parent;
  }
  if (startDate !== undefined) {
    fields.startDate = startDate;
  }
  if (dueDate !== undefined) {
    fields.dueDate = dueDate;
  }
  if (raw.deferred === true) {
    fields.deferred = true;
  }
  if (estimateMinutes !== undefined) {
    fields.estimateMinutes = estimateMinutes;
  }
  return fields;
}

function parseSingleWorkItem(context: ParseItemContext): WorkItem {
  const { raw, filePath, line, fallbackIndex } = context;
  const { description: rawDescription } = raw;
  const explicitId = readOptionalString(raw.id);
  const title = readOptionalString(raw.title) ?? '';
  const state = readOptionalString(raw.state) ?? 'Backlog';
  const properties = asRecord(raw.properties);

  let description = '';
  if (typeof rawDescription === 'string') {
    description = rawDescription;
  }

  let id = `anon-${String(fallbackIndex)}`;
  if (explicitId !== undefined) {
    id = explicitId;
  }

  const base: WorkItem = {
    assignees: readStringArray(raw.assignees),
    dependencies: parseDependencies(raw),
    description,
    hasExplicitId: explicitId !== undefined,
    id,
    labels: readStringArray(raw.labels),
    location: { filePath, line },
    priority: parsePriority(raw.priority),
    properties,
    relations: parseRelations(raw),
    state,
    title,
    type: parseTypeName(raw.type),
  };

  return { ...base, ...buildOptionalFields(raw, properties) };
}

export type { ParseItemContext };
export {
  asRecord,
  isRecord,
  parseEstimateMinutes,
  parseSingleWorkItem,
  parseStateGroup,
  readOptionalString,
};
