import process from 'node:process';
import { loadWorkspace } from '@/entities/work/index.ts';
import type { GraphCommandOptions } from '@/features/workGraph/index.ts';
import { runGraphCommand } from '@/features/workGraph/index.ts';
import { formatLintReport, lintWorkspace } from '@/features/workLint/index.ts';
import { LpmError } from '@/shared/lib/errors/index.ts';
import type { ParsedCommand } from './cliParser.ts';
import { parseCliArgs } from './cliParser.ts';

const VERSION = '0.1.0';

const HELP_TEXT = [
  `lpm ${VERSION} — LOOP Project Management CLI`,
  '',
  'Usage:',
  '  lpm lint [dir] [--profile biz|dev] [--json]',
  '  lpm graph ready [dir] [--json]',
  '  lpm graph blocked [dir] [--json]',
  '  lpm graph tree [dir] [--root <ID>] [--json]',
  '  lpm graph neighborhood [dir] --id <ID> [--depth <N>] [--json]',
  '  lpm graph impact [dir] --id <ID> [--json]',
  '  lpm graph orphans [dir] [--json]',
  '  lpm graph mermaid [dir] [--root <ID>]',
  '  lpm --version | --help',
].join('\n');

interface CliIo {
  readonly writeErr: (text: string) => void;
  readonly writeOut: (text: string) => void;
}

function executeParsed(parsed: ParsedCommand, io: CliIo): number {
  switch (parsed.kind) {
    case 'help': {
      io.writeOut(`${HELP_TEXT}\n`);
      return 0;
    }
    case 'version': {
      io.writeOut(`lpm ${VERSION}\n`);
      return 0;
    }
    case 'lint': {
      const workspace = loadWorkspace(parsed.dir);
      const report = lintWorkspace(workspace, parsed.profile);
      if (parsed.asJson) {
        io.writeOut(`${JSON.stringify(report, null, 2)}\n`);
      } else {
        io.writeOut(`${formatLintReport(report)}\n`);
      }
      if (report.errorCount > 0) {
        return 1;
      }
      return 0;
    }
    case 'graph': {
      const workspace = loadWorkspace(parsed.dir);
      const options: {
        subcommand: GraphCommandOptions['subcommand'];
        workspace: GraphCommandOptions['workspace'];
        asJson: boolean;
        itemId?: string;
        depth?: number;
      } = {
        asJson: parsed.asJson,
        subcommand: parsed.subcommand,
        workspace,
      };
      if (parsed.itemId !== undefined) {
        options.itemId = parsed.itemId;
      }
      if (parsed.depth !== undefined) {
        options.depth = parsed.depth;
      }
      io.writeOut(`${runGraphCommand(options)}\n`);
      return 0;
    }
    default: {
      const exhaustive: never = parsed;
      throw new LpmError({
        code: 'INVALID_ARGS',
        message: `Unhandled command: ${String(exhaustive)}`,
      });
    }
  }
}

function runCli(argv: readonly string[], io: CliIo): number {
  try {
    return executeParsed(parseCliArgs(argv), io);
  } catch (error: unknown) {
    if (error instanceof LpmError) {
      io.writeErr(`error [${error.code}]: ${error.message}\n`);
      return 1;
    }
    let detail = String(error);
    if (error instanceof Error) {
      detail = error.message;
    }
    io.writeErr(`error: ${detail}\n`);
    return 1;
  }
}

if (import.meta.main) {
  const exitCode = runCli(process.argv.slice(2), {
    writeErr: (text) => {
      process.stderr.write(text);
    },
    writeOut: (text) => {
      process.stdout.write(text);
    },
  });
  process.exit(exitCode);
}

export type { CliIo };
export { runCli };
