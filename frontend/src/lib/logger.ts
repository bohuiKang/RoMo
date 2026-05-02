type LogLevel = "error" | "warn";

export type LogContext = Record<string, unknown>;

// 운영 환경에서는 브라우저 콘솔에 내부 오류가 노출되지 않도록 로그를 막습니다.
const isLoggerEnabled = process.env.NODE_ENV !== "production";

function writeLog(
  level: LogLevel,
  message: string,
  error?: unknown,
  context?: LogContext,
) {
  if (!isLoggerEnabled) {
    return;
  }

  const details: unknown[] = [];

  // planId, jobId 같은 부가 정보는 메시지 문자열에 붙이지 않고 객체로 분리합니다.
  if (context && Object.keys(context).length > 0) {
    details.push(context);
  }

  // Error 객체나 원본 예외는 마지막 인자로 넘겨 콘솔에서 스택을 확인할 수 있게 합니다.
  if (error !== undefined) {
    details.push(error);
  }

  console[level](message, ...details);
}

export const logger = {
  error(message: string, error?: unknown, context?: LogContext) {
    writeLog("error", message, error, context);
  },

  warn(message: string, error?: unknown, context?: LogContext) {
    writeLog("warn", message, error, context);
  },
};
