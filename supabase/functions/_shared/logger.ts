// Structured JSON logs for edge functions (backend.md section 12). Never pass tokens, keys, emails,
// phone numbers or anything about children in the context.

export type LogLevel = "debug" | "info" | "warn" | "error";

export type LogContext = Readonly<Record<string, string | number | boolean | null>>;

type LogMethod = (event: string, context?: LogContext) => void;

export type Logger = {
  readonly info: LogMethod;
  readonly warn: LogMethod;
  readonly error: LogMethod;
};

export type LogWriter = (level: LogLevel, line: string) => void;

export type CreateLoggerOptions = {
  readonly requestId: string;
  readonly operation: string;
  readonly write?: LogWriter;
};

const writeToConsole: LogWriter = (level, line) => {
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
};

export function createLogger(options: CreateLoggerOptions): Logger {
  const { requestId, operation, write = writeToConsole } = options;
  const log = (level: LogLevel, event: string, context: LogContext = {}) => {
    write(level, JSON.stringify({ level, requestId, operation, event, ...context }));
  };
  return {
    info: (event, context) => {
      log("info", event, context);
    },
    warn: (event, context) => {
      log("warn", event, context);
    },
    error: (event, context) => {
      log("error", event, context);
    },
  };
}
