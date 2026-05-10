# Focus Chrome Extension Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Chrome MV3 extension that nags the user with escalating urgency when they leave a designated "focus tab" for too long.

**Architecture:** A service worker (`background.js`) tracks active tab and window focus using `chrome.tabs.onActivated` and `chrome.windows.onFocusChanged`, scheduling `chrome.alarms` for three escalation stages. A content script (`content.js`) handles the stage-3 overlay. The popup and options page communicate with the background via `chrome.runtime.sendMessage`.

**Tech Stack:** Vanilla JS, Chrome Manifest V3, `chrome.alarms`, `chrome.notifications`, `chrome.storage.local`, Jest (pure logic tests), pngjs (icon generation)

---

## File Map

| File | Responsibility |
|---|---|
| `manifest.json` | MV3 manifest — permissions, entry points |
| `background.js` | Service worker — all timer/alarm/state/escalation logic |
| `content.js` | Content script — stage-3 overlay injection |
| `popup.html` + `popup.js` | Extension icon UI — status display, stop/snooze |
| `options.html` + `options.js` | Settings page — configure thresholds |
| `lib/timer.js` | Pure functions (CommonJS) — used by tests |
| `tests/timer.test.js` | Jest tests for pure logic |
| `scripts/generate-icons.js` | Node script — generates PNG icons |
| `icons/icon{16,32,48,128}.png` | Extension icons (generated) |
| `package.json` | jest + pngjs dev dependencies |

---

## Task 1: Project Scaffold

**Files:**
- Create: `manifest.json`
- Create: `package.json`
- Create: `background.js` (stub)
- Create: `content.js` (stub)
- Create: `popup.html` (stub)
- Create: `popup.js` (stub)
- Create: `options.html` (stub)
- Create: `options.js` (stub)
- Create: `lib/timer.js` (stub)
- Create: `tests/timer.test.js` (stub)
- Create: `scripts/generate-icons.js` (stub)

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "focus-chrome",
  "version": "1.0.0",
  "description": "Stay tethered to your focus tab",
  "scripts": {
    "test": "jest",
    "generate-icons": "node scripts/generate-icons.js"
  },
  "devDependencies": {
    "jest": "^29.7.0",
    "pngjs": "^7.0.0"
  }
}
```

- [ ] **Step 2: Install dependencies**

```bash
cd /Users/shaul/repos/focus-chrome
npm install
```

Expected: `node_modules/` created, no errors.

- [ ] **Step 3: Create `manifest.json`**

```json
{
  "manifest_version": 3,
  "name": "Focus",
  "version": "1.0.0",
  "description": "Stay tethered to your focus tab",
  "permissions": [
    "tabs",
    "alarms",
    "notifications",
    "storage",
    "contextMenus",
    "scripting",
    "activeTab"
  ],
  "background": {
    "service_worker": "background.js"
  },
  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": ["content.js"],
      "run_at": "document_idle"
    }
  ],
  "action": {
    "default_popup": "popup.html",
    "default_icon": {
      "16": "icons/icon16.png",
      "32": "icons/icon32.png",
      "48": "icons/icon48.png",
      "128": "icons/icon128.png"
    }
  },
  "options_page": "options.html",
  "icons": {
    "16": "icons/icon16.png",
    "32": "icons/icon32.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  }
}
```

- [ ] **Step 4: Create stub files**

Create these files with empty content:
- `background.js` — `// Focus background service worker`
- `content.js` — `// Focus content script`
- `popup.html` — `<!DOCTYPE html><html><body></body></html>`
- `popup.js` — `// Focus popup`
- `options.html` — `<!DOCTYPE html><html><body></body></html>`
- `options.js` — `// Focus options`
- `lib/timer.js` — `// Pure timer utilities`
- `tests/timer.test.js` — `// Timer tests`
- `scripts/generate-icons.js` — `// Icon generator`

- [ ] **Step 5: Create `icons/` directory**

```bash
mkdir -p /Users/shaul/repos/focus-chrome/icons
```

- [ ] **Step 6: Commit scaffold**

```bash
git init
git add .
git commit -m "chore: project scaffold"
```

---

## Task 2: Pure Logic + Tests

**Files:**
- Create: `lib/timer.js`
- Create: `tests/timer.test.js`

- [ ] **Step 1: Write the failing tests**

```javascript
// tests/timer.test.js
const { formatDuration, computeRemainingDelays, DEFAULT_SETTINGS, validateSettings } = require('../lib/timer');

describe('formatDuration', () => {
  test('under 60s shows seconds', () => {
    expect(formatDuration(30)).toBe('30s');
    expect(formatDuration(0)).toBe('0s');
    expect(formatDuration(59)).toBe('59s');
  });

  test('exactly 60s shows 1m', () => {
    expect(formatDuration(60)).toBe('1m');
  });

  test('over 60s shows minutes and seconds', () => {
    expect(formatDuration(90)).toBe('1m 30s');
    expect(formatDuration(120)).toBe('2m');
    expect(formatDuration(125)).toBe('2m 5s');
  });
});

describe('DEFAULT_SETTINGS', () => {
  test('has expected defaults', () => {
    expect(DEFAULT_SETTINGS.stage1Delay).toBe(30);
    expect(DEFAULT_SETTINGS.stage2Delay).toBe(120);
    expect(DEFAULT_SETTINGS.stage3Delay).toBe(300);
    expect(DEFAULT_SETTINGS.snoozeDuration).toBe(300);
    expect(DEFAULT_SETTINGS.soundEnabled).toBe(false);
  });
});

describe('computeRemainingDelays', () => {
  test('no time elapsed returns full delays', () => {
    const result = computeRemainingDelays(DEFAULT_SETTINGS, 0);
    expect(result.stage1).toBe(30);
    expect(result.stage2).toBe(120);
    expect(result.stage3).toBe(300);
  });

  test('some elapsed time reduces remaining delays', () => {
    const result = computeRemainingDelays(DEFAULT_SETTINGS, 20);
    expect(result.stage1).toBe(10);
    expect(result.stage2).toBe(100);
    expect(result.stage3).toBe(280);
  });

  test('elapsed past a threshold returns 0 for that stage', () => {
    const result = computeRemainingDelays(DEFAULT_SETTINGS, 50);
    expect(result.stage1).toBe(0);
    expect(result.stage2).toBe(70);
    expect(result.stage3).toBe(250);
  });

  test('all thresholds exceeded returns all zeros', () => {
    const result = computeRemainingDelays(DEFAULT_SETTINGS, 400);
    expect(result.stage1).toBe(0);
    expect(result.stage2).toBe(0);
    expect(result.stage3).toBe(0);
  });
});

describe('validateSettings', () => {
  test('valid settings returns null (no error)', () => {
    expect(validateSettings({ stage1Delay: 30, stage2Delay: 120, stage3Delay: 300 })).toBeNull();
  });

  test('stage1 >= stage2 returns error', () => {
    expect(validateSettings({ stage1Delay: 120, stage2Delay: 30, stage3Delay: 300 })).toMatch(/increasing/);
  });

  test('stage2 >= stage3 returns error', () => {
    expect(validateSettings({ stage1Delay: 30, stage2Delay: 300, stage3Delay: 120 })).toMatch(/increasing/);
  });

  test('equal stages returns error', () => {
    expect(validateSettings({ stage1Delay: 30, stage2Delay: 30, stage3Delay: 300 })).toMatch(/increasing/);
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test
```

Expected: FAIL — `Cannot find module '../lib/timer'`

- [ ] **Step 3: Implement `lib/timer.js`**

```javascript
// lib/timer.js
const DEFAULT_SETTINGS = {
  stage1Delay: 30,
  stage2Delay: 120,
  stage3Delay: 300,
  snoozeDuration: 300,
  soundEnabled: false,
};

function formatDuration(seconds) {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

function computeRemainingDelays(settings, elapsedSeconds) {
  return {
    stage1: Math.max(0, settings.stage1Delay - elapsedSeconds),
    stage2: Math.max(0, settings.stage2Delay - elapsedSeconds),
    stage3: Math.max(0, settings.stage3Delay - elapsedSeconds),
  };
}

function validateSettings(settings) {
  if (settings.stage1Delay >= settings.stage2Delay || settings.stage2Delay >= settings.stage3Delay) {
    return 'Stage delays must be in increasing order: Stage 1 < Stage 2 < Stage 3';
  }
  return null;
}

module.exports = { DEFAULT_SETTINGS, formatDuration, computeRemainingDelays, validateSettings };
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test
```

Expected: All 12 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/timer.js tests/timer.test.js
git commit -m "feat: pure timer utilities with tests"
```

---

## Task 3: Background — Init, Session & Context Menu

**Files:**
- Modify: `background.js`

- [ ] **Step 1: Write `background.js`**

```javascript
// background.js

const DEFAULT_SETTINGS = {
  stage1Delay: 30,
  stage2Delay: 120,
  stage3Delay: 300,
  snoozeDuration: 300,
  soundEnabled: false,
};

// In-memory state (backed by chrome.storage.local)
let session = null;       // { focusTabId, focusTabTitle, focusTabFavicon }
let awayStartTime = null; // ms timestamp when user left focus tab
let snoozed = false;

// ── Lifecycle ─────────────────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(onInstalled);
chrome.runtime.onStartup.addListener(restoreSession);

async function onInstalled() {
  chrome.contextMenus.create({
    id: 'setFocusTab',
    title: 'Set as Focus Tab',
    contexts: ['page'],
  });
  const stored = await chrome.storage.local.get('settings');
  if (!stored.settings) {
    await chrome.storage.local.set({ settings: DEFAULT_SETTINGS });
  }
  await restoreSession();
}

async function restoreSession() {
  const stored = await chrome.storage.local.get(['session', 'awayStartTime', 'snoozed']);
  session = stored.session || null;
  awayStartTime = stored.awayStartTime || null;
  snoozed = stored.snoozed || false;

  if (session && awayStartTime && !snoozed) {
    const elapsedSeconds = (Date.now() - awayStartTime) / 1000;
    const settings = await getSettings();
    await scheduleAlarms(settings, elapsedSeconds);
  }

  if (session) updateBadge();
}

// ── Settings ──────────────────────────────────────────────────────────────────

async function getSettings() {
  const stored = await chrome.storage.local.get('settings');
  return stored.settings || DEFAULT_SETTINGS;
}

// ── Session ───────────────────────────────────────────────────────────────────

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'setFocusTab') return;

  await chrome.alarms.clearAll();

  session = {
    focusTabId: tab.id,
    focusTabTitle: tab.title || tab.url,
    focusTabFavicon: tab.favIconUrl || '',
  };
  awayStartTime = null;
  snoozed = false;

  await chrome.storage.local.set({ session, awayStartTime: null, snoozed: false });

  chrome.action.setBadgeText({ text: '' });
  chrome.action.setBadgeBackgroundColor({ color: '#22c55e' });

  const activeTab = await getActiveTab();
  if (activeTab && activeTab.id !== session.focusTabId) {
    await startAwayTimer();
  }
});

async function endSession() {
  session = null;
  awayStartTime = null;
  snoozed = false;
  await chrome.alarms.clearAll();
  await chrome.storage.local.set({ session: null, awayStartTime: null, snoozed: false });
  chrome.action.setBadgeText({ text: '' });
  await hideOverlayOnAllTabs();
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab || null;
}

function updateBadge() {
  if (!session) return;
  if (snoozed) {
    chrome.action.setBadgeText({ text: 'Z' });
    chrome.action.setBadgeBackgroundColor({ color: '#6b7280' });
  } else if (awayStartTime) {
    chrome.action.setBadgeText({ text: '!' });
    chrome.action.setBadgeBackgroundColor({ color: '#ef4444' });
  } else {
    chrome.action.setBadgeText({ text: '' });
    chrome.action.setBadgeBackgroundColor({ color: '#22c55e' });
  }
}

async function hideOverlayOnAllTabs() {
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    if (tab.id) {
      chrome.tabs.sendMessage(tab.id, { type: 'HIDE_OVERLAY' }).catch(() => {});
    }
  }
}
```

- [ ] **Step 2: Load in Chrome to verify no errors**

1. Open `chrome://extensions`, enable "Developer mode"
2. Click "Load unpacked" → select `/Users/shaul/repos/focus-chrome`
3. Confirm extension loads with no errors
4. Right-click any tab → confirm "Set as Focus Tab" appears in the context menu
5. Click it → open service worker inspector → confirm no console errors

- [ ] **Step 3: Commit**

```bash
git add background.js
git commit -m "feat: background init, session management, context menu"
```

---

## Task 4: Background — Tab & Window Tracking

**Files:**
- Modify: `background.js` (append to existing file)

- [ ] **Step 1: Append tab and window tracking to `background.js`**

```javascript
// ── Tab & Window Tracking ─────────────────────────────────────────────────────

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  if (!session) return;
  if (tabId === session.focusTabId) {
    await onReturnToFocusTab();
  } else {
    await startAwayTimer();
  }
});

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (!session) return;
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    await startAwayTimer();
  } else {
    const activeTab = await getActiveTab();
    if (activeTab && activeTab.id === session.focusTabId) {
      await onReturnToFocusTab();
    } else {
      await startAwayTimer();
    }
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  if (!session || tabId !== session.focusTabId) return;
  await endSession();
  chrome.notifications.create('focusTabClosed', {
    type: 'basic',
    iconUrl: 'icons/icon48.png',
    title: 'Focus session ended',
    message: 'Your focus tab was closed.',
  });
});

async function startAwayTimer() {
  if (!session) return;
  if (awayStartTime) return; // already tracking — don't reset the clock

  awayStartTime = Date.now();
  snoozed = false;
  await chrome.storage.local.set({ awayStartTime, snoozed: false });

  const settings = await getSettings();
  await scheduleAlarms(settings, 0);
  updateBadge();
}

async function onReturnToFocusTab() {
  if (!session) return;

  awayStartTime = null;
  snoozed = false;
  await chrome.alarms.clearAll();
  await chrome.storage.local.set({ awayStartTime: null, snoozed: false });

  chrome.action.setBadgeText({ text: '' });
  chrome.action.setBadgeBackgroundColor({ color: '#22c55e' });
  chrome.notifications.clear('focusNag').catch(() => {});
  await hideOverlayOnAllTabs();
}
```

- [ ] **Step 2: Reload extension and verify tracking**

1. Reload extension in `chrome://extensions`
2. Right-click a tab → "Set as Focus Tab"
3. Switch to a different tab — no errors in service worker console
4. Switch back to focus tab — no errors
5. Switch to another Chrome window — no errors
6. Cmd+Tab to a non-Chrome app and back — no errors

- [ ] **Step 3: Commit**

```bash
git add background.js
git commit -m "feat: tab and window tracking"
```

---

## Task 5: Background — Alarms & Escalation

**Files:**
- Modify: `background.js` (append to existing file)

- [ ] **Step 1: Append alarm scheduling and escalation triggers to `background.js`**

```javascript
// ── Alarms & Escalation ───────────────────────────────────────────────────────

async function scheduleAlarms(settings, elapsedSeconds) {
  await chrome.alarms.clearAll();

  const remaining1 = Math.max(0, settings.stage1Delay - elapsedSeconds);
  const remaining2 = Math.max(0, settings.stage2Delay - elapsedSeconds);
  const remaining3 = Math.max(0, settings.stage3Delay - elapsedSeconds);

  if (remaining1 > 0) {
    chrome.alarms.create('stage1', { delayInMinutes: remaining1 / 60 });
  } else {
    await triggerStage1();
  }

  if (remaining2 > 0) {
    chrome.alarms.create('stage2', { delayInMinutes: remaining2 / 60 });
  } else {
    await triggerStage2(settings);
  }

  if (remaining3 > 0) {
    chrome.alarms.create('stage3', { delayInMinutes: remaining3 / 60 });
  } else {
    await triggerStage3(settings);
  }
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (!session || !awayStartTime) return;
  const settings = await getSettings();
  switch (alarm.name) {
    case 'stage1': await triggerStage1(); break;
    case 'stage2': await triggerStage2(settings); break;
    case 'stage3': await triggerStage3(settings); break;
    case 'snooze': await onSnoozeEnd(); break;
  }
});

async function triggerStage1() {
  chrome.action.setBadgeText({ text: '!' });
  chrome.action.setBadgeBackgroundColor({ color: '#ef4444' });
}

async function triggerStage2(settings) {
  await triggerStage1();
  const awaySeconds = awayStartTime ? Math.round((Date.now() - awayStartTime) / 1000) : 0;
  const awayLabel = formatDuration(awaySeconds);
  const snoozeLabel = formatDuration(settings.snoozeDuration);

  chrome.notifications.create('focusNag', {
    type: 'basic',
    iconUrl: 'icons/icon48.png',
    title: 'Away for ' + awayLabel + ' — get back to it',
    message: 'Focus tab: ' + session.focusTabTitle,
    buttons: [
      { title: '← Go back now' },
      { title: 'Snooze ' + snoozeLabel },
    ],
    requireInteraction: false,
  });
}

async function triggerStage3(settings) {
  await triggerStage1();
  const awaySeconds = awayStartTime ? Math.round((Date.now() - awayStartTime) / 1000) : 0;
  const activeTab = await getActiveTab();
  if (activeTab && activeTab.id) {
    chrome.tabs.sendMessage(activeTab.id, {
      type: 'SHOW_OVERLAY',
      focusTabTitle: session.focusTabTitle,
      awaySeconds,
      snoozeDuration: settings.snoozeDuration,
    }).catch(() => {});
  }
}

chrome.notifications.onButtonClicked.addListener(async (notifId, buttonIndex) => {
  if (notifId !== 'focusNag') return;
  chrome.notifications.clear('focusNag');
  if (buttonIndex === 0) {
    await goToFocusTab();
  } else {
    await snooze();
  }
});

async function goToFocusTab() {
  if (!session) return;
  try {
    await chrome.tabs.update(session.focusTabId, { active: true });
    const tab = await chrome.tabs.get(session.focusTabId);
    await chrome.windows.update(tab.windowId, { focused: true });
  } catch {
    // Tab was closed; onRemoved will end the session
  }
}

function formatDuration(seconds) {
  if (seconds < 60) return seconds + 's';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? m + 'm ' + s + 's' : m + 'm';
}
```

- [ ] **Step 2: Reload extension and verify stage 1**

1. Reload extension
2. Right-click a tab → "Set as Focus Tab"
3. Switch to another tab
4. Wait 30s → red `!` badge appears ✓

- [ ] **Step 3: Lower thresholds to test notification quickly**

In the service worker DevTools console:
```javascript
chrome.storage.local.set({ settings: { stage1Delay: 5, stage2Delay: 10, stage3Delay: 20, snoozeDuration: 300, soundEnabled: false } });
```
Set focus tab, switch away. Verify:
- 5s → badge `!`
- 10s → OS notification with "← Go back now" and "Snooze 5m" buttons ✓

- [ ] **Step 4: Reset settings**

```javascript
chrome.storage.local.remove('settings');
```

Reload extension.

- [ ] **Step 5: Commit**

```bash
git add background.js
git commit -m "feat: alarm scheduling and three-stage escalation"
```

---

## Task 6: Background — Snooze & Message Handler

**Files:**
- Modify: `background.js` (append to existing file)

- [ ] **Step 1: Append snooze and message handler to `background.js`**

```javascript
// ── Snooze ────────────────────────────────────────────────────────────────────

async function snooze() {
  if (!session) return;

  snoozed = true;
  awayStartTime = null;
  await chrome.alarms.clearAll();
  await chrome.storage.local.set({ snoozed: true, awayStartTime: null });

  chrome.action.setBadgeText({ text: 'Z' });
  chrome.action.setBadgeBackgroundColor({ color: '#6b7280' });
  await hideOverlayOnAllTabs();

  const settings = await getSettings();
  chrome.alarms.create('snooze', { delayInMinutes: settings.snoozeDuration / 60 });
}

async function onSnoozeEnd() {
  snoozed = false;
  await chrome.storage.local.set({ snoozed: false });

  const activeTab = await getActiveTab();
  if (activeTab && session && activeTab.id === session.focusTabId) {
    await onReturnToFocusTab();
  } else {
    await startAwayTimer();
  }
}

// ── Message Handler ───────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  handleMessage(msg).then(sendResponse);
  return true;
});

async function handleMessage(msg) {
  switch (msg.type) {
    case 'GET_STATUS': {
      const settings = await getSettings();
      return { session, awayStartTime, snoozed, settings };
    }
    case 'STOP_SESSION':
      await endSession();
      return { ok: true };
    case 'SNOOZE':
      await snooze();
      return { ok: true };
    case 'GO_BACK':
      await goToFocusTab();
      return { ok: true };
    default:
      return null;
  }
}
```

- [ ] **Step 2: Verify snooze flow**

Using lowered thresholds (set via DevTools console):
```javascript
chrome.storage.local.set({ settings: { stage1Delay: 5, stage2Delay: 10, stage3Delay: 60, snoozeDuration: 15, soundEnabled: false } });
```
1. Set focus tab, switch away
2. When notification appears → click "Snooze 15s"
3. Badge shows `Z`, notification dismissed ✓
4. After 15s → timer restarts; badge returns to `!` after 5s ✓
5. Reset: `chrome.storage.local.remove('settings')`, reload extension

- [ ] **Step 3: Commit**

```bash
git add background.js
git commit -m "feat: snooze logic and message handler"
```

---

## Task 7: Content Script — Overlay

**Files:**
- Modify: `content.js`

- [ ] **Step 1: Write `content.js`**

All user-supplied strings are inserted via `textContent` to prevent XSS.

```javascript
// content.js
let overlay = null;

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'SHOW_OVERLAY') {
    showOverlay(msg.focusTabTitle, msg.awaySeconds, msg.snoozeDuration);
  } else if (msg.type === 'HIDE_OVERLAY') {
    hideOverlay();
  }
});

function showOverlay(title, awaySeconds, snoozeDuration) {
  if (overlay) hideOverlay();

  overlay = document.createElement('div');
  overlay.id = '__focus_overlay__';
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    background: 'rgba(0,0,0,0.75)',
    zIndex: '2147483647',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  });

  const card = document.createElement('div');
  Object.assign(card.style, {
    background: '#1f2937',
    color: '#f9fafb',
    borderRadius: '12px',
    padding: '32px 40px',
    textAlign: 'center',
    maxWidth: '420px',
    boxShadow: '0 25px 50px rgba(0,0,0,0.5)',
  });

  const emoji = document.createElement('div');
  emoji.textContent = '👀'; // 👀
  emoji.style.cssText = 'font-size:36px;margin-bottom:12px';

  const heading = document.createElement('h2');
  heading.textContent = 'Away for ' + formatDuration(awaySeconds) + ' — time to refocus';
  heading.style.cssText = 'margin:0 0 8px;font-size:20px;font-weight:600';

  const subtitle = document.createElement('p');
  subtitle.style.cssText = 'margin:0 0 24px;color:#9ca3af;font-size:14px';
  const subtitleLabel = document.createTextNode('Focus tab: ');
  const subtitleStrong = document.createElement('strong');
  subtitleStrong.style.color = '#f9fafb';
  subtitleStrong.textContent = title; // textContent: safe, no XSS
  subtitle.appendChild(subtitleLabel);
  subtitle.appendChild(subtitleStrong);

  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;gap:12px;justify-content:center';

  const goBack = document.createElement('button');
  goBack.textContent = '← Go back now';
  goBack.style.cssText = 'background:#3b82f6;color:#fff;border:none;border-radius:8px;padding:10px 20px;font-size:14px;font-weight:600;cursor:pointer';

  const snoozeBtn = document.createElement('button');
  snoozeBtn.textContent = 'Snooze ' + formatDuration(snoozeDuration);
  snoozeBtn.style.cssText = 'background:#374151;color:#d1d5db;border:none;border-radius:8px;padding:10px 20px;font-size:14px;cursor:pointer';

  actions.appendChild(goBack);
  actions.appendChild(snoozeBtn);
  card.appendChild(emoji);
  card.appendChild(heading);
  card.appendChild(subtitle);
  card.appendChild(actions);
  overlay.appendChild(card);
  document.body.appendChild(overlay);

  goBack.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'GO_BACK' });
    hideOverlay();
  });

  snoozeBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'SNOOZE' });
    hideOverlay();
  });
}

function hideOverlay() {
  if (overlay) {
    overlay.remove();
    overlay = null;
  }
}

function formatDuration(seconds) {
  if (seconds < 60) return seconds + 's';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? m + 'm ' + s + 's' : m + 'm';
}
```

- [ ] **Step 2: Reload extension and verify overlay**

Using lowered thresholds:
```javascript
chrome.storage.local.set({ settings: { stage1Delay: 5, stage2Delay: 10, stage3Delay: 15, snoozeDuration: 30, soundEnabled: false } });
```
1. Set focus tab, switch to another tab
2. After 15s → overlay appears on current tab with "👀 Away for 15s — time to refocus" ✓
3. "← Go back now" → Chrome switches to focus tab, overlay disappears ✓
4. Repeat → "Snooze 30s" → overlay disappears, badge shows `Z` ✓
5. After 30s → timer restarts ✓
6. Reset and reload extension

- [ ] **Step 3: Commit**

```bash
git add content.js
git commit -m "feat: content script overlay for stage 3"
```

---

## Task 8: Popup

**Files:**
- Modify: `popup.html`
- Modify: `popup.js`

- [ ] **Step 1: Write `popup.html`**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Focus</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 280px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #111827;
      color: #f9fafb;
      padding: 16px;
    }
    .header { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: #6b7280; flex-shrink: 0; }
    .dot.active { background: #22c55e; }
    .dot.away { background: #ef4444; }
    .dot.snoozed { background: #6b7280; }
    h1 { font-size: 16px; font-weight: 600; }
    .tab-name {
      font-size: 14px; color: #d1d5db; margin-bottom: 4px;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .status { font-size: 13px; color: #9ca3af; margin-bottom: 16px; }
    .stage-label { color: #fbbf24; display: block; margin-top: 2px; }
    .actions { display: flex; flex-direction: column; gap: 8px; }
    button {
      width: 100%; padding: 8px; border: none; border-radius: 8px;
      font-size: 13px; font-weight: 500; cursor: pointer;
    }
    .btn-snooze { background: #374151; color: #d1d5db; }
    .btn-stop { background: #dc2626; color: #fff; }
    .idle { color: #6b7280; font-size: 13px; text-align: center; padding: 8px 0 12px; }
    .footer { text-align: center; margin-top: 12px; }
    .footer a { color: #4b5563; font-size: 12px; text-decoration: none; }
    .footer a:hover { color: #9ca3af; }
  </style>
</head>
<body>
  <div class="header">
    <div class="dot" id="dot"></div>
    <h1>Focus</h1>
  </div>
  <div id="content"></div>
  <div class="footer"><a id="settingsLink" href="#">&#9881; Settings</a></div>
  <script src="popup.js"></script>
</body>
</html>
```

- [ ] **Step 2: Write `popup.js`**

All user content (tab title) is inserted via `textContent` to prevent XSS.

```javascript
// popup.js
const content = document.getElementById('content');
const dot = document.getElementById('dot');

document.getElementById('settingsLink').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

function formatDuration(ms) {
  const s = Math.round(ms / 1000);
  if (s < 60) return s + 's';
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? m + 'm ' + rem + 's' : m + 'm';
}

function getStageLabelText(awayMs, settings) {
  const s = awayMs / 1000;
  if (s >= settings.stage3Delay) return 'Stage 3 — overlay active';
  if (s >= settings.stage2Delay) return 'Stage 2 — notification sent';
  if (s >= settings.stage1Delay) return 'Stage 1 — badge shown';
  return null;
}

function buildActiveView(session, awayMs, isAway, snoozed, settings) {
  const wrapper = document.createElement('div');

  const tabName = document.createElement('div');
  tabName.className = 'tab-name';
  tabName.title = session.focusTabTitle;
  tabName.textContent = session.focusTabTitle; // textContent: safe

  const statusEl = document.createElement('div');
  statusEl.className = 'status';
  const statusText = document.createTextNode(
    snoozed
      ? 'Snoozed — timer paused'
      : isAway
        ? 'Away for ' + formatDuration(awayMs)
        : 'On focus tab ✓'
  );
  statusEl.appendChild(statusText);

  if (isAway && !snoozed) {
    const label = getStageLabelText(awayMs, settings);
    if (label) {
      const span = document.createElement('span');
      span.className = 'stage-label';
      span.textContent = label;
      statusEl.appendChild(span);
    }
  }

  const actions = document.createElement('div');
  actions.className = 'actions';

  if (isAway && !snoozed) {
    const snoozeBtn = document.createElement('button');
    snoozeBtn.className = 'btn-snooze';
    snoozeBtn.textContent = 'Snooze ' + formatDuration(settings.snoozeDuration * 1000);
    snoozeBtn.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ type: 'SNOOZE' });
      render();
    });
    actions.appendChild(snoozeBtn);
  }

  const stopBtn = document.createElement('button');
  stopBtn.className = 'btn-stop';
  stopBtn.textContent = 'Stop session';
  stopBtn.addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'STOP_SESSION' });
    render();
  });
  actions.appendChild(stopBtn);

  wrapper.appendChild(tabName);
  wrapper.appendChild(statusEl);
  wrapper.appendChild(actions);
  return wrapper;
}

async function render() {
  let status;
  try {
    status = await chrome.runtime.sendMessage({ type: 'GET_STATUS' });
  } catch {
    dot.className = 'dot';
    content.textContent = '';
    const p = document.createElement('p');
    p.className = 'idle';
    p.textContent = 'Extension not ready.';
    content.appendChild(p);
    return;
  }

  if (!status || !status.session) {
    dot.className = 'dot';
    content.textContent = '';
    const p = document.createElement('p');
    p.className = 'idle';
    p.textContent = 'No focus session running. Right-click any tab to start.';
    content.appendChild(p);
    return;
  }

  const { session, awayStartTime, snoozed, settings } = status;
  const awayMs = awayStartTime ? Date.now() - awayStartTime : 0;
  const isAway = !!awayStartTime;

  if (snoozed) dot.className = 'dot snoozed';
  else if (isAway) dot.className = 'dot away';
  else dot.className = 'dot active';

  content.textContent = '';
  content.appendChild(buildActiveView(session, awayMs, isAway, snoozed, settings));
}

render();
setInterval(render, 1000);
```

- [ ] **Step 3: Reload extension and verify popup**

1. Reload extension
2. Click icon → "No focus session running" ✓
3. Right-click tab → "Set as Focus Tab"
4. Click icon → tab name shown, green dot ✓
5. Switch away → click icon → red dot, "Away for Xs", stage label updates live ✓
6. Click "Stop session" → popup resets ✓

- [ ] **Step 4: Commit**

```bash
git add popup.html popup.js
git commit -m "feat: popup UI with live status"
```

---

## Task 9: Options Page

**Files:**
- Modify: `options.html`
- Modify: `options.js`

- [ ] **Step 1: Write `options.html`**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Focus &#8212; Settings</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #111827;
      color: #f9fafb;
      padding: 40px;
      max-width: 480px;
    }
    h1 { font-size: 22px; font-weight: 700; margin-bottom: 6px; }
    .subtitle { color: #6b7280; font-size: 14px; margin-bottom: 32px; }
    .field { margin-bottom: 24px; }
    label { display: block; font-size: 14px; font-weight: 500; margin-bottom: 4px; }
    .hint { font-size: 12px; color: #6b7280; margin-bottom: 6px; }
    input[type="number"] {
      width: 100%;
      padding: 8px 12px;
      background: #1f2937;
      border: 1px solid #374151;
      border-radius: 8px;
      color: #f9fafb;
      font-size: 14px;
    }
    input[type="number"]:focus { outline: none; border-color: #3b82f6; }
    .checkbox-row { display: flex; align-items: center; gap: 10px; }
    input[type="checkbox"] { width: 16px; height: 16px; cursor: pointer; accent-color: #3b82f6; }
    .checkbox-label { font-size: 14px; color: #d1d5db; }
    .error { color: #f87171; font-size: 13px; margin-top: 8px; display: none; }
    .saved { color: #4ade80; font-size: 13px; margin-top: 8px; display: none; }
    button {
      margin-top: 8px;
      padding: 10px 24px;
      background: #3b82f6;
      color: #fff;
      border: none;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    button:hover { background: #2563eb; }
  </style>
</head>
<body>
  <h1>Focus Settings</h1>
  <p class="subtitle">All delays are in seconds.</p>

  <div class="field">
    <label for="stage1">Stage 1 delay &#8212; badge</label>
    <div class="hint">Seconds before the red badge appears (min: 30)</div>
    <input type="number" id="stage1" min="30" max="3600" step="1">
  </div>

  <div class="field">
    <label for="stage2">Stage 2 delay &#8212; notification</label>
    <div class="hint">Seconds before the OS notification fires</div>
    <input type="number" id="stage2" min="31" max="7200" step="1">
  </div>

  <div class="field">
    <label for="stage3">Stage 3 delay &#8212; overlay</label>
    <div class="hint">Seconds before the full-page overlay appears</div>
    <input type="number" id="stage3" min="32" max="7200" step="1">
  </div>

  <div class="field">
    <label for="snooze">Snooze duration</label>
    <div class="hint">How long a snooze lasts (seconds)</div>
    <input type="number" id="snooze" min="30" max="3600" step="1">
  </div>

  <div class="field">
    <label>Notifications</label>
    <div class="checkbox-row">
      <input type="checkbox" id="sound">
      <span class="checkbox-label">Play a sound with the stage 2 notification</span>
    </div>
  </div>

  <button id="saveBtn">Save settings</button>
  <p class="error" id="errorMsg"></p>
  <p class="saved" id="savedMsg">Settings saved!</p>

  <script src="options.js"></script>
</body>
</html>
```

- [ ] **Step 2: Write `options.js`**

```javascript
// options.js
const DEFAULT_SETTINGS = {
  stage1Delay: 30,
  stage2Delay: 120,
  stage3Delay: 300,
  snoozeDuration: 300,
  soundEnabled: false,
};

async function load() {
  const stored = await chrome.storage.local.get('settings');
  const s = Object.assign({}, DEFAULT_SETTINGS, stored.settings || {});
  document.getElementById('stage1').value = s.stage1Delay;
  document.getElementById('stage2').value = s.stage2Delay;
  document.getElementById('stage3').value = s.stage3Delay;
  document.getElementById('snooze').value = s.snoozeDuration;
  document.getElementById('sound').checked = s.soundEnabled;
}

document.getElementById('saveBtn').addEventListener('click', async () => {
  const stage1 = parseInt(document.getElementById('stage1').value, 10);
  const stage2 = parseInt(document.getElementById('stage2').value, 10);
  const stage3 = parseInt(document.getElementById('stage3').value, 10);
  const snooze = parseInt(document.getElementById('snooze').value, 10);
  const sound = document.getElementById('sound').checked;

  const errorEl = document.getElementById('errorMsg');
  const savedEl = document.getElementById('savedMsg');

  if (stage1 >= stage2 || stage2 >= stage3) {
    errorEl.textContent = 'Stage delays must increase: Stage 1 < Stage 2 < Stage 3';
    errorEl.style.display = 'block';
    savedEl.style.display = 'none';
    return;
  }

  errorEl.style.display = 'none';
  await chrome.storage.local.set({
    settings: { stage1Delay: stage1, stage2Delay: stage2, stage3Delay: stage3, snoozeDuration: snooze, soundEnabled: sound },
  });
  savedEl.style.display = 'block';
  setTimeout(() => { savedEl.style.display = 'none'; }, 2000);
});

load();
```

- [ ] **Step 3: Verify options page**

1. Reload extension
2. Click extension icon → "⚙ Settings"
3. Values load correctly: 30, 120, 300, 300, unchecked ✓
4. Set Stage 1 = 120, Stage 2 = 60 → Save → error message appears ✓
5. Set 15, 30, 60, snooze 60 → Save → "Settings saved!" ✓
6. Close and reopen options → new values persist ✓
7. Set focus tab, switch away → new thresholds respected ✓

- [ ] **Step 4: Commit**

```bash
git add options.html options.js
git commit -m "feat: options page with threshold configuration"
```

---

## Task 10: Icons

**Files:**
- Modify: `scripts/generate-icons.js`
- Create: `icons/icon16.png`, `icons/icon32.png`, `icons/icon48.png`, `icons/icon128.png`

- [ ] **Step 1: Write `scripts/generate-icons.js`**

```javascript
// scripts/generate-icons.js
const { PNG } = require('pngjs');
const fs = require('fs');
const path = require('path');

const SIZES = [16, 32, 48, 128];
const FG = { r: 59, g: 130, b: 246 };    // #3b82f6 blue
const DOT = { r: 255, g: 255, b: 255 };  // white center dot

for (const size of SIZES) {
  const png = new PNG({ width: size, height: size });
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - 0.5;
  const innerR = size / 6;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (size * y + x) * 4;
      const dist = Math.sqrt(Math.pow(x + 0.5 - cx, 2) + Math.pow(y + 0.5 - cy, 2));

      if (dist <= innerR) {
        png.data[idx] = DOT.r;
        png.data[idx + 1] = DOT.g;
        png.data[idx + 2] = DOT.b;
        png.data[idx + 3] = 255;
      } else if (dist <= outerR) {
        png.data[idx] = FG.r;
        png.data[idx + 1] = FG.g;
        png.data[idx + 2] = FG.b;
        png.data[idx + 3] = 255;
      } else {
        png.data[idx + 3] = 0;
      }
    }
  }

  const buf = PNG.sync.write(png);
  fs.writeFileSync(path.join(__dirname, '..', 'icons', 'icon' + size + '.png'), buf);
  console.log('Generated icons/icon' + size + '.png (' + buf.length + ' bytes)');
}
```

- [ ] **Step 2: Generate icons**

```bash
npm run generate-icons
```

Expected:
```
Generated icons/icon16.png (...)
Generated icons/icon32.png (...)
Generated icons/icon48.png (...)
Generated icons/icon128.png (...)
```

- [ ] **Step 3: Reload extension and verify icon**

1. Reload extension in `chrome://extensions`
2. Blue circle icon appears in extensions toolbar ✓
3. Blue circle icon appears on the `chrome://extensions` tile ✓

- [ ] **Step 4: Commit**

```bash
git add scripts/generate-icons.js icons/
git commit -m "feat: generate extension icons"
```

---

## Task 11: End-to-End Verification

- [ ] **Step 1: Run unit tests**

```bash
npm test
```

Expected: All 12 tests PASS ✓

- [ ] **Step 2: Happy path**
  1. Load unpacked extension at `chrome://extensions`
  2. Right-click a tab → "Set as Focus Tab"
  3. Popup shows tab name, green dot ✓

- [ ] **Step 3: Stage 1 — badge**
  - Switch to different tab, wait 30s → red `!` badge ✓

- [ ] **Step 4: Stage 2 — notification**
  - Wait until 2 min → OS notification with "← Go back now" and "Snooze 5m" ✓

- [ ] **Step 5: Notification snooze**
  - Click "Snooze 5m" → badge shows `Z` ✓
  - After 5 min → badge returns to `!`, new notification fires ✓

- [ ] **Step 6: Stage 3 — overlay**
  - Wait past 5 min → overlay on current tab ✓
  - "← Go back now" → switches to focus tab, overlay gone, badge clears ✓

- [ ] **Step 7: Cross-app**
  - Set focus tab → Cmd+Tab to another app → after 2 min OS notification fires ✓
  - Return to Chrome on wrong tab → after 5 min overlay appears ✓

- [ ] **Step 8: Focus tab closed**
  - Set focus tab → close it → notification "Focus session ended" ✓
  - Popup shows idle state ✓

- [ ] **Step 9: Settings respected**
  - Options: Stage 1 = 10s, Stage 2 = 20s, Stage 3 = 30s → Save
  - Set focus tab, switch away → verify 10s / 20s / 30s thresholds ✓

- [ ] **Step 10: Chrome restart**
  - Set focus tab, switch away, quit Chrome, reopen
  - Session restored, timer continues from where it left off ✓

- [ ] **Step 11: Final commit**

```bash
git add .
git commit -m "chore: final verification complete"
```
