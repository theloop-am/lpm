type LpmErrorCode =
  'INVALID_ARGS' | 'IO_ERROR' | 'YAML_PARSE_ERROR' | 'SCHEMA_VALIDATION_ERROR' | 'NOT_FOUND';

interface LpmErrorOptions {
  readonly cause?: unknown;
  readonly code: LpmErrorCode;
  readonly message: string;
}

class LpmError extends Error {
  readonly code: LpmErrorCode;

  constructor(options: LpmErrorOptions) {
    super(options.message, { cause: options.cause });
    this.name = 'LpmError';
    this.code = options.code;
  }
}

export type { LpmErrorCode, LpmErrorOptions };
export { LpmError };
