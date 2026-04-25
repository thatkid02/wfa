# WFA — Work From AI

Multi-channel bridge between AI coding agents and real-world interfaces.

```
"Hey Siri, ask pi what files changed today"
  -> WFA receives the request via HTTP
  -> WFA forwards to pi (coding agent)
  -> pi processes it (reads files, runs commands, checks Chrome tabs)
  -> pi responds conversationally
  -> WFA sends response back
  -> Siri reads it aloud
```

## Channels

| Channel | Status | Description |
|---------|--------|-------------|
| **Siri** | Active | Voice interface via iPhone Siri Shortcuts |
| More | Coming | Slack, SMS, web, API, etc. |

## Quick Start

```bash
# Install
git clone <repo-url>
cd wfa
npm install

# Start the Siri channel
npm start

# Or directly
npx tsx src/main.ts siri
```

Then set up the Siri Shortcut on your iPhone (see SETUP.md).

## Architecture

```
src/
├── main.ts                    # Entry point — dispatches to channels
├── logger.ts                  # Shared logging (used by all channels)
├── channels/
│   └── siri/
│       ├── index.ts           # Siri channel exports
│       └── server.ts          # HTTP server for Siri Shortcuts
└── skills/
    ├── siri-voice/SKILL.md    # Conversational output for Siri
    └── chrome-tabs/SKILL.md   # Read Chrome browser tabs
```

Adding a new channel:
```typescript
// src/channels/slack/index.ts
export async function startSlackChannel() { ... }

// src/main.ts
case "slack":
  await startSlackChannel();
  break;
```

## Configuration

| Env Variable | Default | Channel | Description |
|-------------|---------|---------|-------------|
| `WFA_PORT` | `3371` | siri | Server port |
| `WFA_KEY` | (none) | siri | API key for auth |
| `PI_BIN` | `pi` | all | Path to pi binary |

## Development

```bash
npm run check          # Format check + lint
npm run format         # Format code (oxfmt)
npm run lint           # Lint code (oxlint)
npm run build          # Compile TypeScript
```

Pre-commit hook (husky) runs `oxfmt` and `oxlint` automatically.

## Skills

The Siri channel loads two pi skills:

| Skill | Purpose |
|-------|---------|
| **siri-voice** | Formats responses for Siri (conversational, no markdown, no process narration) |
| **chrome-tabs** | Reads open Chrome tabs, URLs, and page content via AppleScript |

## License

MIT
