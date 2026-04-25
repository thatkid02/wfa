/**
 * WFA — Siri Channel
 *
 * Bridges Siri Shortcuts on iPhone with the pi coding agent.
 * Siri Shortcut → HTTP request → pi subagent → response read by Siri.
 *
 * Endpoints:
 *   GET  /pi?q=hello             → JSON response { response, usage }
 *   GET  /pi?prompt=hello        → same as above
 *   POST /pi                     → JSON body: { "prompt": "..." }
 *   POST /pi/text                → plain text body, returns plain text
 *   GET  /health                 → health check
 */

export { startSiriChannel } from "./server.js";
