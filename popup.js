// popup.js
const content = document.getElementById('content');
const dot = document.getElementById('dot');

document.getElementById('settingsLink').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

// Takes milliseconds (unlike background.js/content.js which take seconds)
function formatDuration(ms) {
  const s = Math.round(Math.max(0, ms / 1000));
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

  if (snoozed) {
    const wakeBtn = document.createElement('button');
    wakeBtn.className = 'btn-snooze';
    wakeBtn.textContent = 'Cancel snooze';
    wakeBtn.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ type: 'WAKE_UP' });
      render();
    });
    actions.appendChild(wakeBtn);
  } else if (isAway) {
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
