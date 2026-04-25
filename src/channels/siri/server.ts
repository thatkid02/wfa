/**
 * WFA — Siri Channel Server
 *
 * HTTP server that receives requests from Siri Shortcuts, spawns pi,
 * and returns conversational responses for Siri to read aloud.
 */

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { spawn } from "node:child_process";
import { homedir, hostname, networkInterfaces } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { log, nextRequestId, type LogType } from "../../logger.js";

// ── Configuration ────────────────────────────────────────────────────

const PORT = Number.parseInt(process.env.WFA_PORT || process.env.PI_SIRI_PORT || "3371", 10);
const API_KEY = process.env.WFA_KEY || process.env.PI_SIRI_KEY || "";
const PI_BIN = process.env.PI_BIN || "pi";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SKILLS_DIR = join(__dirname, "..", "..", "..", "src", "skills");

// ── Types ────────────────────────────────────────────────────────────

interface UsageInfo {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  cost: number;
}

interface PiResult {
  response: string;
  usage: UsageInfo;
}

interface ToolExecutionEvent {
  type: string;
  toolCallId?: string;
  toolName?: string;
  args?: unknown;
  partialResult?: {
    content?: Array<{ type: string; text?: string }>;
  };
  result?: {
    content?: Array<{ type: string; text?: string }>;
  };
}

interface TurnEndEvent {
  type: "turn_end";
  message?: {
    usage?: {
      input?: number;
      output?: number;
      cacheRead?: number;
      cacheWrite?: number;
      cost?: { total?: number };
    };
  };
}

interface AgentEndEvent {
  type: "agent_end";
  messages?: Array<{
    usage?: {
      input?: number;
      output?: number;
      cacheRead?: number;
      cacheWrite?: number;
      cost?: { total?: number };
    };
  }>;
}

// ── Helpers ──────────────────────────────────────────────────────────

interface NetworkInfo {
  address: string;
  family: string;
  internal: boolean;
}

function getLocalIPs(): string[] {
  const nets = networkInterfaces();
  const ips: string[] = [];
  for (const name of Object.keys(nets)) {
    const interfaces = nets[name];
    if (!interfaces) continue;
    for (const net of interfaces as NetworkInfo[]) {
      if (net.family === "IPv4" && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

function parseJSON<T>(body: string): T | null {
  try {
    return JSON.parse(body) as T;
  } catch {
    return null;
  }
}

function collectBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let body = "";
    req.on("data", (chunk: Buffer) => {
      body += chunk.toString();
    });
    req.on("end", () => resolve(body));
  });
}

// ── Pi Subprocess ────────────────────────────────────────────────────

function askPi(prompt: string, rid: number): Promise<PiResult> {
  return new Promise((resolve, reject) => {
    const env: Record<string, string | undefined> = {
      ...process.env,
      HOME: process.env.HOME || homedir(),
    };

    const child = spawn(
      PI_BIN,
      [
        "--mode",
        "json",
        "--no-session",
        "--skill",
        join(SKILLS_DIR, "siri-voice"),
        "--skill",
        join(SKILLS_DIR, "chrome-tabs"),
        "--append-system-prompt",
        "CRITICAL: Your response must be read aloud by Siri. " +
          "Use ONLY plain conversational sentences. " +
          "NO markdown formatting - no backticks, asterisks, hash symbols, or dashes at line starts. " +
          "Plain punctuation (periods, commas) is fine. " +
          "Do NOT narrate your process. Never say 'I checked', 'I ran', 'I found'. " +
          "Give the direct answer as if you already knew it. Be brief.",
      ],
      {
        env: env as NodeJS.ProcessEnv,
        stdio: ["pipe", "pipe", "pipe"],
      },
    );

    let textResponse = "";
    let stderr = "";
    const usageInfo: UsageInfo = {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      cost: 0,
    };

    function parseJsonlLine(line: string): void {
      try {
        const event = JSON.parse(line);

        if (event.type === "message_update" && event.assistantMessageEvent?.type === "text_delta") {
          textResponse += event.assistantMessageEvent.delta;
        }

        if (
          event.type === "message_update" &&
          event.assistantMessageEvent?.type === "thinking_delta"
        ) {
          const text: string = event.assistantMessageEvent.delta || "";
          if (text.trim()) process.stdout.write(text);
        }

        if (event.type === "tool_execution_start") {
          const te = event as ToolExecutionEvent;
          const args = typeof te.args === "string" ? te.args : JSON.stringify(te.args);
          console.log();
          log("TOOL", `[#${rid}] ${te.toolName}`, { args: args.slice(0, 300) });
        }

        if (event.type === "tool_execution_update") {
          const te = event as ToolExecutionEvent;
          const contents = te.partialResult?.content;
          if (contents && contents.length > 0) {
            for (const c of contents) {
              if (c.type === "text" && c.text?.trim()) {
                const lines = c.text.trim().split("\n");
                for (const l of lines.slice(-10)) {
                  if (l.trim()) console.log("  \u2502 " + l.trim().slice(0, 200));
                }
              }
            }
          }
        }

        if (event.type === "tool_execution_end") {
          const te = event as ToolExecutionEvent;
          const contents = te.result?.content;
          if (contents && contents.length > 0) {
            for (const c of contents) {
              if (c.type === "text" && c.text?.trim()) {
                const lines = c.text.trim().split("\n");
                for (const l of lines.slice(-5)) {
                  if (l.trim()) console.log("  \u2514 " + l.trim().slice(0, 200));
                }
              }
            }
          }
          log("TOOL", `[#${rid}] ${te.toolName} done`);
        }

        if (event.type === "turn_end") {
          const te = event as TurnEndEvent;
          const u = te.message?.usage;
          if (u) {
            usageInfo.input = u.input || 0;
            usageInfo.output = u.output || 0;
            usageInfo.cacheRead = u.cacheRead || 0;
            usageInfo.cacheWrite = u.cacheWrite || 0;
            usageInfo.cost = u.cost?.total || 0;
          }
        }

        if (event.type === "agent_end") {
          const ae = event as AgentEndEvent;
          if (ae.messages) {
            for (let i = ae.messages.length - 1; i >= 0; i--) {
              const u = ae.messages[i].usage;
              if (u) {
                usageInfo.input = u.input || 0;
                usageInfo.output = u.output || 0;
                usageInfo.cacheRead = u.cacheRead || 0;
                usageInfo.cacheWrite = u.cacheWrite || 0;
                usageInfo.cost = u.cost?.total || 0;
                break;
              }
            }
          }
        }
      } catch {
        // Skip malformed JSON lines
      }
    }

    child.stdout?.on("data", (data: Buffer) => {
      const lines = data.toString().split("\n");
      for (const line of lines) {
        if (line.trim()) parseJsonlLine(line);
      }
    });

    child.stderr?.on("data", (data: Buffer) => {
      stderr += data.toString();
    });

    child.on("close", (code) => {
      if (textResponse.trim()) {
        resolve({ response: textResponse.trim(), usage: usageInfo });
      } else {
        reject(new Error(stderr.trim() || `pi exited with code ${code}`));
      }
    });

    child.on("error", (err) => {
      reject(new Error(`Failed to start pi: ${err.message}`));
    });

    child.stdin?.write(prompt);
    child.stdin?.end();
  });
}

// ── HTTP Server ──────────────────────────────────────────────────────

function setCORS(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-API-Key",
  };
}

function sendJSON(
  res: ServerResponse,
  status: number,
  data: Record<string, unknown>,
  rid: number,
): void {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json",
    ...setCORS(),
  });
  res.end(body);

  if (data.response && typeof data.response === "string") {
    log("RESP", `[#${rid}] ${status} (${data.response.length} chars)`);
    console.log(data.response + "\n");
  } else {
    log("RESP", `[#${rid}] ${status}`, data);
  }
}

function createPiServer() {
  return createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const rid = nextRequestId();

    if (req.method === "OPTIONS") {
      res.writeHead(204, setCORS());
      res.end();
      return;
    }

    if (req.method === "GET" && (req.url === "/" || req.url === "/health")) {
      sendJSON(res, 200, { status: "ok", server: "wfa-siri" }, rid);
      return;
    }

    if (API_KEY) {
      const provided =
        req.headers["x-api-key"] || req.headers["authorization"]?.replace(/^Bearer\s+/i, "") || "";
      const urlKey = new URL(
        req.url || "/",
        `http://${req.headers.host || "localhost"}`,
      ).searchParams.get("key");
      if ((provided || urlKey) !== API_KEY) {
        log("ERR", `[#${rid}] Auth failed from ${req.socket.remoteAddress}`);
        sendJSON(res, 401, { error: "Unauthorized." }, rid);
        return;
      }
    }

    try {
      const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
      let prompt: string | undefined;

      if (req.method === "GET" && url.pathname === "/pi") {
        prompt = url.searchParams.get("q") || url.searchParams.get("prompt") || undefined;
      } else if (req.method === "POST" && url.pathname.startsWith("/pi")) {
        const body = await collectBody(req);
        const contentType = req.headers["content-type"] || "";
        if (contentType.includes("application/json")) {
          const parsed = parseJSON<Record<string, string>>(body);
          prompt = parsed?.prompt || parsed?.message || parsed?.q;
        } else {
          prompt = body.trim();
        }
      }

      if (!prompt) {
        log("ERR", `[#${rid}] Missing prompt`, {
          method: req.method,
          url: req.url,
        });
        sendJSON(
          res,
          400,
          {
            error: "Missing prompt.",
            usage: {
              get: "/pi?q=your+question",
              post: { prompt: "your question" },
            },
          },
          rid,
        );
        return;
      }

      log("REQ", `[#${rid}] from ${req.socket.remoteAddress}`, {
        method: req.method,
      });
      log("REQ", `[#${rid}] Prompt (${prompt.length} chars):`);
      console.log(prompt + "\n");

      log("PI", `[#${rid}] Calling pi...`);
      const startTime = Date.now();
      const { response, usage } = await askPi(prompt, rid);
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

      log("USAGE", `[#${rid}] Usage`, {
        input: usage.input.toLocaleString(),
        output: usage.output.toLocaleString(),
        cacheRead: usage.cacheRead.toLocaleString(),
        cacheWrite: usage.cacheWrite.toLocaleString(),
        cost: `$${usage.cost.toFixed(4)}`,
      });

      log("OK" as LogType, `[#${rid}] pi responded in ${elapsed}s`, {
        chars: response.length,
      });

      if (url.pathname === "/pi/text") {
        res.writeHead(200, {
          "Content-Type": "text/plain; charset=utf-8",
          ...setCORS(),
        });
        res.end(response);
        log("RESP", `[#${rid}] 200 (${response.length} chars)`);
        console.log(response + "\n");
      } else {
        sendJSON(res, 200, { response, prompt, usage }, rid);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      log("ERR", `[#${rid}] ${message}`);
      sendJSON(res, 500, { error: message }, rid);
    }
  });
}

// ── Start ────────────────────────────────────────────────────────────

export async function startSiriChannel(): Promise<void> {
  const server = createPiServer();

  return new Promise((resolve) => {
    server.listen(PORT, "0.0.0.0", () => {
      const ips = getLocalIPs();

      console.log();
      console.log(`  Channel:  Siri Bridge`);
      console.log(`  Server:   http://0.0.0.0:${PORT}`);
      console.log(`  Host:     ${hostname()}`);
      console.log();

      if (ips.length > 0) {
        console.log("  From iPhone (same Wi-Fi):");
        for (const ip of ips) {
          console.log(`    http://${ip}:${PORT}/pi/text`);
        }
        console.log();
      }

      if (API_KEY) {
        console.log("  Auth: X-API-Key header required");
        console.log();
      }

      console.log("  Test:");
      console.log(`    curl "http://127.0.0.1:${PORT}/pi?q=hello"`);
      console.log(`    curl -X POST http://127.0.0.1:${PORT}/pi/text \\`);
      console.log(`      -H "Content-Type: text/plain" -d "hello"`);
      console.log();

      resolve();
    });
  });
}

// Allow direct run: npx tsx src/channels/siri/server.ts
const isMain =
  process.argv[1] &&
  fileURLToPath(import.meta.url).endsWith(process.argv[1].replace(/^.*[/\\]/, ""));
if (isMain) {
  startSiriChannel();
}
