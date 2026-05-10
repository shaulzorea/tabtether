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
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'setFocusTab',
      title: 'Set as Focus Tab',
      contexts: ['page'],
    });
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

  if (session && snoozed && !awayStartTime) {
    // Chrome restarted while snoozed — snooze alarm is gone; reschedule with full duration
    const settings = await getSettings();
    chrome.alarms.create('snooze', { delayInMinutes: settings.snoozeDuration / 60 });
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
  await chrome.notifications.clear('focusNag').catch(() => {});
  await hideOverlayOnAllTabs();
}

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
  if (!session) return;
  if (!awayStartTime && alarm.name !== 'snooze') return;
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

  await chrome.notifications.create('focusNag', {
    type: 'basic',
    iconUrl: 'icons/icon48.png',
    title: 'Away for ' + awayLabel + ' — get back to it',
    message: 'Focus tab: ' + session.focusTabTitle,
    // Note: notification action buttons do not fire on macOS — the popup and
    // stage-3 overlay provide the snooze/go-back paths on that platform.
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
  seconds = Math.round(Math.max(0, seconds));
  if (seconds < 60) return seconds + 's';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? m + 'm ' + s + 's' : m + 'm';
}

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
  if (!session) return;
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
  handleMessage(msg).then(sendResponse).catch(err => sendResponse({ error: err?.message || 'Unknown error' }));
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
    case 'WAKE_UP':
      await onSnoozeEnd();
      return { ok: true };
    default:
      return null;
  }
}
