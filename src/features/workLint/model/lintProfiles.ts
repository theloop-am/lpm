import type { LintProfileName } from '@/entities/work/index.ts';
import type { LintProfileConfig } from './lintRuleModel.ts';

const BIZ_PROFILE: LintProfileConfig = {
  maxSpikeMinutes: 180,
  maxTaskMinutes: 180,
  minTaskMinutes: 15,
  name: 'biz',
  rules: {
    cognitiveLoadRequired: 'warning',
    danglingReference: 'error',
    dependencyCycle: 'error',
    duplicateId: 'error',
    emptyTitle: 'error',
    invalidDateRange: 'error',
    missingId: 'warning',
    missingParent: 'error',
    omFqnFormat: 'warning',
    spikeParent: 'error',
    spikeTemplate: 'error',
    spikeTimebox: 'error',
    taskAtomicityBounds: 'error',
  },
};

const DEV_PROFILE: LintProfileConfig = {
  maxSpikeMinutes: 180,
  maxTaskMinutes: 480,
  minTaskMinutes: 15,
  name: 'dev',
  rules: {
    cognitiveLoadRequired: 'off',
    danglingReference: 'error',
    dependencyCycle: 'error',
    duplicateId: 'error',
    emptyTitle: 'error',
    invalidDateRange: 'error',
    missingId: 'warning',
    missingParent: 'warning',
    omFqnFormat: 'warning',
    spikeParent: 'error',
    spikeTemplate: 'warning',
    spikeTimebox: 'warning',
    taskAtomicityBounds: 'off',
  },
};

function getLintProfile(name: LintProfileName): LintProfileConfig {
  if (name === 'biz') {
    return BIZ_PROFILE;
  }
  return DEV_PROFILE;
}

export { BIZ_PROFILE, DEV_PROFILE, getLintProfile };
