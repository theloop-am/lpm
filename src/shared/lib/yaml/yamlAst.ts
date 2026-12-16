import type { Document, Node } from 'yaml';
import { isMap, isNode, isSeq, LineCounter, parseDocument } from 'yaml';
import { LpmError } from '../errors/index.ts';

interface ParsedYamlFile {
  readonly data: unknown;
  readonly document: Document;
  readonly filePath: string;
  readonly lineCounter: LineCounter;
}

function parseYamlWithLines(filePath: string, content: string): ParsedYamlFile {
  const lineCounter = new LineCounter();
  const document = parseDocument(content, { lineCounter });
  if (document.errors.length > 0) {
    const [firstError] = document.errors;
    let detail = 'Unknown YAML syntax error';
    if (firstError !== undefined) {
      detail = firstError.message;
    }
    throw new LpmError({
      cause: firstError,
      code: 'YAML_PARSE_ERROR',
      message: `Failed to parse YAML file ${filePath}: ${detail}`,
    });
  }
  return {
    data: document.toJS(),
    document,
    filePath,
    lineCounter,
  };
}

function getNodeLine(node: Node | null | undefined, lineCounter: LineCounter): number {
  if (node === null || node === undefined) {
    return 1;
  }
  const { range } = node;
  if (range === null || range === undefined) {
    return 1;
  }
  const pos = lineCounter.linePos(range[0]);
  return pos.line;
}

function extractSeqLines(items: readonly unknown[], lineCounter: LineCounter): readonly number[] {
  const lines: number[] = [];
  for (const entry of items) {
    if (isNode(entry)) {
      lines.push(getNodeLine(entry, lineCounter));
    } else {
      lines.push(1);
    }
  }
  return lines;
}

function getWorkItemNodeLines(parsed: ParsedYamlFile): readonly number[] {
  const { contents } = parsed.document;
  if (contents === null || contents === undefined) {
    return [];
  }
  if (isSeq(contents)) {
    return extractSeqLines(contents.items, parsed.lineCounter);
  }
  if (isMap(contents)) {
    const workitemsNode = contents.get('workitems', true);
    if (isSeq(workitemsNode)) {
      return extractSeqLines(workitemsNode.items, parsed.lineCounter);
    }
    return [getNodeLine(contents, parsed.lineCounter)];
  }
  return [];
}

export type { ParsedYamlFile };
export { getNodeLine, getWorkItemNodeLines, parseYamlWithLines };
