import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { LpmError } from '@/shared/lib/errors/index.ts';
import { getWorkItemNodeLines, parseYamlWithLines } from '@/shared/lib/yaml/index.ts';
import type {
  LintProfileName,
  LoadedWorkspace,
  ProjectConfig,
  StateDefinition,
  WorkItem,
} from './workItemModel.ts';
import {
  asRecord,
  isRecord,
  parseSingleWorkItem,
  parseStateGroup,
  readOptionalString,
} from './workItemParser.ts';

const RESERVED_WORK_FILES = new Set([
  'cycles.yaml',
  'modules.yaml',
  'milestones.yaml',
  'pages.yaml',
]);

function compareNames(left: string, right: string): number {
  return left.localeCompare(right);
}

function parseProjectConfig(rootDir: string): ProjectConfig {
  const configPath = join(rootDir, 'plane.yaml');
  if (!existsSync(configPath)) {
    return {
      profile: 'dev',
      projectKey: 'PROJ',
      projectName: 'Project',
      workspace: 'default',
    };
  }
  const content = readFileSync(configPath, 'utf8');
  const parsed = parseYamlWithLines(configPath, content);
  const data = asRecord(parsed.data);
  const project = asRecord(data.project);
  const lpmSection = asRecord(data.lpm);

  const workspace = readOptionalString(data.workspace) ?? 'default';
  const projectKey = readOptionalString(project.key) ?? 'PROJ';
  const projectName = readOptionalString(project.name) ?? projectKey;

  const { profile: rawProfile } = lpmSection;
  let profile: LintProfileName = 'dev';
  if (rawProfile === 'biz' || rawProfile === 'dev') {
    profile = rawProfile;
  }
  return { profile, projectKey, projectName, workspace };
}

function loadStates(rootDir: string): ReadonlyMap<string, StateDefinition> {
  const statesPath = join(rootDir, 'schema', 'states.yaml');
  const map = new Map<string, StateDefinition>();
  if (!existsSync(statesPath)) {
    return map;
  }
  const content = readFileSync(statesPath, 'utf8');
  const parsed = parseYamlWithLines(statesPath, content);
  const data = asRecord(parsed.data);
  const rawStates = asRecord(data.states);

  for (const [name, rawDef] of Object.entries(rawStates)) {
    if (isRecord(rawDef)) {
      map.set(name, { group: parseStateGroup(rawDef.group), name });
    }
  }
  return map;
}

function extractRawItems(data: unknown): readonly Record<string, unknown>[] {
  if (Array.isArray(data)) {
    return data.filter(isRecord);
  }
  if (isRecord(data)) {
    if (Array.isArray(data.workitems)) {
      return data.workitems.filter(isRecord);
    }
    if (typeof data.title === 'string') {
      return [data];
    }
  }
  return [];
}

function loadWorkItemsFromFile(
  rootDir: string,
  fullPath: string,
  startIndex: number,
): readonly WorkItem[] {
  const content = readFileSync(fullPath, 'utf8');
  const displayPath = relative(rootDir, fullPath);
  const parsed = parseYamlWithLines(displayPath, content);
  const rawItems = extractRawItems(parsed.data);
  const lines = getWorkItemNodeLines(parsed);
  const items: WorkItem[] = [];

  for (let index = 0; index < rawItems.length; index += 1) {
    const raw = rawItems[index];
    if (raw !== undefined) {
      const line = lines[index] ?? 1;
      items.push(
        parseSingleWorkItem({
          fallbackIndex: startIndex + index + 1,
          filePath: displayPath,
          line,
          raw,
        }),
      );
    }
  }
  return items;
}

function isWorkItemsYaml(fileName: string): boolean {
  const isYaml = fileName.endsWith('.yaml') || fileName.endsWith('.yml');
  return isYaml && !RESERVED_WORK_FILES.has(fileName);
}

function loadWorkspace(rootDir: string): LoadedWorkspace {
  if (!existsSync(rootDir)) {
    throw new LpmError({
      code: 'NOT_FOUND',
      message: `Workspace directory does not exist: ${rootDir}`,
    });
  }
  const config = parseProjectConfig(rootDir);
  const states = loadStates(rootDir);
  const workDir = join(rootDir, 'work');
  const items: WorkItem[] = [];

  if (existsSync(workDir)) {
    const entries = readdirSync(workDir).filter(isWorkItemsYaml).sort(compareNames);
    for (const entry of entries) {
      const loaded = loadWorkItemsFromFile(rootDir, join(workDir, entry), items.length);
      items.push(...loaded);
    }
  }

  return { config, items, rootDir, states };
}

export { loadWorkspace };
