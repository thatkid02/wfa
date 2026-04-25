# WFA — Siri Channel Setup

Connect your iPhone to pi (coding agent) via Siri.

## Prerequisites

- WFA server running on your Mac (see README.md)
- iPhone on the **same Wi-Fi** as your Mac
- Your Mac's local IP address (shown when you start the server)

## Step 1: Create the Shortcut

1. Open the **Shortcuts** app on your iPhone
2. Tap **+** (top right) → **Rename** it to **"Ask Pi"** → **Done**

### Add the actions:

**① Get Contents of URL**
- **URL:** `http://192.168.31.37:3371/pi/text`
  *(replace 192.168.31.37 with your Mac's actual IP)*
- **Method:** `POST`
- **Headers:** Tap **Add new header**:
  - Key: `Content-Type`
  - Value: `text/plain`
- **Request Body:** Choose **Text** → tap **"Select Magic Variable"** → choose **"Shortcut Input"**

**② Speak Text**
- Leave as-is (auto-connects)

Your shortcut: `[Get Contents of URL] -> [Speak Text]`

## Step 2: Test It

Tap the play button at the bottom of the shortcut. When prompted, type:
```
what files are in this project
```

WFA will forward to pi, and Siri will speak the answer.

## Step 3: Use with Voice

Just say:
```
"Hey Siri, Ask Pi what files are in my project"
```

Siri passes everything after "Pi" as the input text.

## Troubleshooting

| Problem | Fix |
|---------|-----|
| "Could not connect" | Make sure WFA is running. Check the IP is correct. |
| "Bad Request" | The prompt might be empty. Make sure "Shortcut Input" is connected to the body. |
| Siri cuts off early | Switch to **Dictate Text** action instead. |
| Works on Wi-Fi but not cellular | Use ngrok for remote access (see `./wfa.sh --ngrok`). |

## Remote Access

```bash
./wfa.sh --ngrok
```

This gives you a public URL. Update your Shortcut URL to the ngrok URL.
