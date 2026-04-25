/**
 * WFA — Logger
 *
 * Shared logging utility used across all channels.
 */

let requestId = 0;

export type LogType = "REQ" | "PI" | "RESP" | "ERR" | "OK" | "INFO" | "USAGE" | "TOOL";

const LOG_PREFIX: Record<string, string> = {
  REQ: "\uD83D\uDCE9  ",
  PI: "\uD83E\uDD16  ",
  RESP: "\uD83D\uDCE8  ",
  ERR: "\u274C  ",
  OK: "\u2705  ",
  INFO: "\u2139\uFE0F  ",
  USAGE: "\uD83D\uDCB0  ",
  TOOL: "\uD83D\uDD27  ",
};

export function timestamp(): string {
  return new Date().toLocaleTimeString("en-US", { hour12: false });
}

export function log(type: LogType, msg: string, data?: unknown): void {
  const prefix = LOG_PREFIX[type] || "\uD83D\uDCCC  ";
  const line = data !== undefined ? `${msg} ${JSON.stringify(data)}` : msg;
  console.log(`[${timestamp()}] ${prefix}${line}`);
}

export function nextRequestId(): number {
  return ++requestId;
}
