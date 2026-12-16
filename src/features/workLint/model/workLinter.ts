import type { LintProfileName, LoadedWorkspace, WorkItem } from '@/entities/work/index.ts';
import { buildWorkGraph, detectDependencyCycles } from '@/entities/work/index.ts';
import { getLintProfile } from './lintProfiles.ts';
import type { LintDiagnostic, LintProfileConfig, LintReport } from './lintRuleModel.ts';
import {
  emitDiagnostic,
  lintDatesAndMetadata,
  lintIdentityAndParent,
  lintTypeSpecificRules,
} from './workLintRules.ts';

function lintGraphIntegrity(
  workspace: LoadedWorkspace,
  byId: ReadonlyMap<string, WorkItem>,
  profile: LintProfileConfig,
  diagnostics: LintDiagnostic[],
): void {
  const graph = buildWorkGraph(workspace);
  for (const missing of graph.missingReferences) {
    const sourceItem = byId.get(missing.from);
    if (sourceItem !== undefined) {
      emitDiagnostic({
        diagnostics,
        hint: 'Verify the target id exists in work/*.yaml or pull the latest snapshot from Plane.',
        item: sourceItem,
        message: `Dangling ${missing.label} reference to unknown id "${missing.to}".`,
        profile,
        ruleId: 'danglingReference',
      });
    }
  }
  for (const cycle of detectDependencyCycles(graph)) {
    const [firstId] = cycle;
    if (firstId !== undefined) {
      const sourceItem = byId.get(firstId);
      if (sourceItem !== undefined) {
        emitDiagnostic({
          diagnostics,
          hint: 'Break the circular blocked_by / blocking dependency.',
          item: sourceItem,
          message: `Dependency cycle detected: ${cycle.join(' -> ')}.`,
          profile,
          ruleId: 'dependencyCycle',
        });
      }
    }
  }
}

function lintWorkspace(workspace: LoadedWorkspace, profileOverride?: LintProfileName): LintReport {
  let profileName = workspace.config.profile;
  if (profileOverride !== undefined) {
    profileName = profileOverride;
  }
  const profile = getLintProfile(profileName);
  const diagnostics: LintDiagnostic[] = [];
  const byId = new Map<string, WorkItem>();

  for (const item of workspace.items) {
    if (item.hasExplicitId && byId.has(item.id)) {
      emitDiagnostic({
        diagnostics,
        hint: 'Give each work item a unique id across all work/*.yaml files.',
        item,
        message: `Duplicate work item id "${item.id}".`,
        profile,
        ruleId: 'duplicateId',
      });
    } else {
      byId.set(item.id, item);
    }
  }

  for (const item of workspace.items) {
    lintIdentityAndParent(item, byId, profile, diagnostics);
    lintTypeSpecificRules(item, profile, diagnostics);
    lintDatesAndMetadata(item, profile, diagnostics);
  }
  lintGraphIntegrity(workspace, byId, profile, diagnostics);

  let errorCount = 0;
  let warningCount = 0;
  for (const diagnostic of diagnostics) {
    if (diagnostic.severity === 'error') {
      errorCount += 1;
    } else {
      warningCount += 1;
    }
  }

  return {
    diagnostics,
    errorCount,
    itemCount: workspace.items.length,
    profile: profile.name,
    warningCount,
  };
}

function formatLintReport(report: LintReport): string {
  const lines: string[] = [];
  for (const diag of report.diagnostics) {
    const badge = diag.severity.toUpperCase();
    lines.push(
      `${diag.location.filePath}:${String(diag.location.line)} [${badge}] ${diag.ruleId} (${diag.itemId}): ${diag.message}`,
    );
    lines.push(`  hint: ${diag.hint}`);
  }
  lines.push(
    `Profile "${report.profile}": checked ${String(report.itemCount)} item(s) — ${String(report.errorCount)} error(s), ${String(report.warningCount)} warning(s).`,
  );
  return lines.join('\n');
}

export { formatLintReport, lintWorkspace };
