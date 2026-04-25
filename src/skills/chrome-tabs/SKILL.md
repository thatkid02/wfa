---
name: chrome-tabs
description: >
  Read open Chrome browser tabs, titles, URLs, and page content.
  Use when the user asks about what's in their browser, a web page
  they have open, or to check something on a site they're viewing.
---

# Chrome Tabs

Use `osascript` (AppleScript) to interact with Google Chrome. AppleScript can see **exactly** what's in the user's open Chrome windows and tabs.

## List all open tabs (titles + URLs)

```applescript
tell application "Google Chrome"
    set tabInfo to ""
    repeat with w in windows
        repeat with t in tabs of w
            set tabInfo to tabInfo & (title of t) & " -> " & (URL of t) & return
        end repeat
    end repeat
    return tabInfo
end tell
```

Run this with: `osascript -e '...'`

## Get page text content from a specific tab

```applescript
tell application "Google Chrome"
    return text of tab TAB_NUMBER of window WINDOW_NUMBER
end tell
```

## Execute JavaScript on a page

```applescript
tell application "Google Chrome"
    return execute tab TAB_NUMBER of window WINDOW_NUMBER javascript "JAVASCRIPT_CODE"
end tell
```

For example, to get the full page HTML:
```applescript
tell application "Google Chrome"
    return execute tab 1 of window 1 javascript "document.body.innerText"
end tell
```

## Get tab count

```applescript
tell application "Google Chrome"
    set wCount to count of windows
    set tCount to count of tabs of front window
    return "Windows: " & wCount & ", Front window tabs: " & tCount
end tell
```

## Open a URL in a new tab

```applescript
tell application "Google Chrome"
    tell front window to make new tab with properties {URL:"https://example.com"}
    delay 2 -- wait for page to load
end tell
```

## Notes
- Run each command via `osascript -e '...'` from bash
- Use single quotes around the outer shell command, double quotes inside the AppleScript
- Output might start with a newline — trim it
- If the user asks about something on a specific site, first list tabs, then find the right one and read its content
- The response must be in conversational Siri style (no markdown, no formatting)
