# TabTether

A Chrome extension that keeps you anchored to your focus tab.

When you leave your focus tab, TabTether starts a timer. Stay away too long and it escalates — first an OS notification, then a full-page overlay — until you return.

## How it works

1. Right-click any tab → **Set as Focus Tab**
2. A green bar and a 🎯 prefix appear on the tab so it's easy to spot
3. The moment you switch away, the timer starts
4. If you don't return in time:
   - **Notification** — an OS notification fires, even if Chrome is in the background
   - **Overlay** — a full-page overlay appears on your current tab with a direct link back
5. You can snooze from the notification, overlay, or extension popup
6. Return to your focus tab at any time to reset everything

## Features

- One right-click to set your focus tab
- Visual indicator: green bar + 🎯 tab title prefix
- Two-stage escalation: notification → overlay
- Snooze with configurable duration
- Fully configurable delays via the Settings page
- Persists across Chrome restarts
- No accounts, no data collection, no external servers

## Settings

Open the extension settings to configure:

| Setting | Default | Description |
|---|---|---|
| Notification delay | 2 min | Time before the OS notification fires |
| Overlay delay | 5 min | Time before the full-page overlay appears |
| Snooze duration | 5 min | How long a snooze lasts |

## Installation

### From the Chrome Web Store
*(coming soon)*

### Load unpacked (developer mode)
1. Clone this repo
2. Go to `chrome://extensions`
3. Enable **Developer mode**
4. Click **Load unpacked** and select the repo folder

## Privacy

TabTether collects no data. Everything stays local in your browser. See [PRIVACY.md](PRIVACY.md).
