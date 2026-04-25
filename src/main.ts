#!/usr/bin/env node

/**
 * WFA — Work From AI
 *
 * A multi-channel bridge between AI coding agents and real-world interfaces.
 * Currently supports:
 *   - Siri Shortcuts (macOS + iPhone)
 *   - More channels coming soon...
 *
 * Usage:
 *   npx tsx src/main.ts                          # Default: all channels
 *   npx tsx src/main.ts siri                     # Just Siri bridge
 *   WFA_PORT=3371 npx tsx src/main.ts            # Custom port
 */

import { startSiriChannel } from "./channels/siri/index.js";

const channel = process.argv[2] || "siri";

async function main() {
  console.log("  WFA — Work From AI");
  console.log(`  Channel: ${channel}`);
  console.log();

  switch (channel) {
    case "siri":
      await startSiriChannel();
      break;
    default:
      console.error(`Unknown channel: ${channel}`);
      console.error("Available: siri");
      process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
