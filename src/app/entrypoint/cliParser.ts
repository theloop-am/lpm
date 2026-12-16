import type { LintProfileName } from '@/entities/work/index.ts';
import type { GraphSubcommand } from '@/features/workGraph/index.ts';
import { LpmError } from '@/shared/lib/errors/index.ts';

type ParsedCommand =
  | { readonly kind: 'help' }
  | { readonly kind: 'version' }
  | {
      readonly kind: 'lint';
      readonly dir: string;
      readonly profile?: LintProfileName;
      readonly asJson: boolean;
    }
  | {
      readonly kind: 'graph';
      readonly subcommand: GraphSubcommand;
      readonly dir: string;
      readonly itemId?: string;
      readonly depth?: number;
      readonly asJson: boolean;
    };

function parseGraphSubcommand(raw: string | undefined): GraphSubcommand {
  switch (raw) {
    case 'ready':
    case 'blocked':
    case 'tree':
    case 'neighborhood':
    case 'impact':
    case 'orphans':
    case 'mermaid':
      return raw;
    default:
      throw new LpmError({
        code: 'INVALID_ARGS',
        message:
          'graph requires a subcommand: ready | blocked | tree | neighborhood | impact | orphans | mermaid.',
      });
  }
}

function readFlagValue(args: readonly string[], index: number, flag: string): string {
  const next = args[index + 1];
  if (next === undefined || next.startsWith('-')) {
    throw new LpmError({
      code: 'INVALID_ARGS',
      message: `Flag ${flag} requires a value.`,
    });
  }
  return next;
}

function parseLintArgs(args: readonly string[]): ParsedCommand {
  let dir = '.';
  let profile: LintProfileName | undefined;
  let asJson = false;
  let index = 0;

  while (index < args.length) {
    const token = args[index];
    if (token === '--json') {
      asJson = true;
      index += 1;
    } else if (token === '--profile' || token === '-p') {
      const value = readFlagValue(args, index, token);
      if (value !== 'biz' && value !== 'dev') {
        throw new LpmError({
          code: 'INVALID_ARGS',
          message: `Unknown lint profile "${value}". Expected "biz" or "dev".`,
        });
      }
      profile = value;
      index += 2;
    } else if (token !== undefined && !token.startsWith('-')) {
      dir = token;
      index += 1;
    } else {
      throw new LpmError({
        code: 'INVALID_ARGS',
        message: `Unknown flag for lint: ${String(token)}`,
      });
    }
  }

  const base: ParsedCommand = { asJson, dir, kind: 'lint' };
  if (profile !== undefined) {
    return { ...base, profile };
  }
  return base;
}

interface MutableGraphArgs {
  asJson: boolean;
  depth?: number;
  dir: string;
  itemId?: string;
}

function applyGraphToken(
  args: readonly string[],
  index: number,
  subcommand: GraphSubcommand,
  state: MutableGraphArgs,
): number {
  const token = args[index];
  if (token === '--json') {
    state.asJson = true;
    return index + 1;
  }
  if (token === '--id' || token === '--root') {
    state.itemId = readFlagValue(args, index, token);
    return index + 2;
  }
  if (token === '--depth') {
    const rawDepth = readFlagValue(args, index, token);
    const parsedDepth = Number.parseInt(rawDepth, 10);
    if (!Number.isFinite(parsedDepth) || parsedDepth < 1) {
      throw new LpmError({
        code: 'INVALID_ARGS',
        message: `--depth must be a positive integer, got "${rawDepth}".`,
      });
    }
    state.depth = parsedDepth;
    return index + 2;
  }
  if (token !== undefined && !token.startsWith('-')) {
    state.dir = token;
    return index + 1;
  }
  throw new LpmError({
    code: 'INVALID_ARGS',
    message: `Unknown flag for graph ${subcommand}: ${String(token)}`,
  });
}

function parseGraphArgs(args: readonly string[]): ParsedCommand {
  const [rawSub] = args;
  const subcommand = parseGraphSubcommand(rawSub);
  const state: MutableGraphArgs = { asJson: false, dir: '.' };
  let index = 1;

  while (index < args.length) {
    index = applyGraphToken(args, index, subcommand, state);
  }

  return {
    kind: 'graph',
    subcommand,
    ...state,
  };
}

function parseCliArgs(argv: readonly string[]): ParsedCommand {
  const [command] = argv;
  if (command === undefined || command === '--help' || command === '-h' || command === 'help') {
    return { kind: 'help' };
  }
  if (command === '--version' || command === '-V' || command === 'version') {
    return { kind: 'version' };
  }
  if (command === 'lint') {
    return parseLintArgs(argv.slice(1));
  }
  if (command === 'graph') {
    return parseGraphArgs(argv.slice(1));
  }
  throw new LpmError({
    code: 'INVALID_ARGS',
    message: `Unknown command "${command}". Run "lpm --help" for usage.`,
  });
}

export type { ParsedCommand };
export { parseCliArgs };
