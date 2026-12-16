import type { LintProfileName, SourceLocation } from '@/entities/work/index.ts';

type LintSeverity = 'error' | 'warning' | 'off';

type LintRuleId =
  | 'missingId'
  | 'duplicateId'
  | 'emptyTitle'
  | 'spikeParent'
  | 'dependencyCycle'
  | 'danglingReference'
  | 'missingParent'
  | 'taskAtomicityBounds'
  | 'spikeTemplate'
  | 'spikeTimebox'
  | 'cognitiveLoadRequired'
  | 'invalidDateRange'
  | 'omFqnFormat';

interface LintProfileConfig {
  readonly maxSpikeMinutes: number;
  readonly maxTaskMinutes: number;
  readonly minTaskMinutes: number;
  readonly name: LintProfileName;
  readonly rules: Readonly<Record<LintRuleId, LintSeverity>>;
}

interface LintDiagnostic {
  readonly hint: string;
  readonly itemId: string;
  readonly location: SourceLocation;
  readonly message: string;
  readonly ruleId: LintRuleId;
  readonly severity: 'error' | 'warning';
}

interface LintReport {
  readonly diagnostics: readonly LintDiagnostic[];
  readonly errorCount: number;
  readonly itemCount: number;
  readonly profile: LintProfileName;
  readonly warningCount: number;
}

export type { LintDiagnostic, LintProfileConfig, LintReport, LintRuleId, LintSeverity };
