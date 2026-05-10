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
