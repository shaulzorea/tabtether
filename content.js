// content.js
let overlay = null;
let focusBar = null;
let faviconObserver = null;

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'SHOW_OVERLAY') {
    showOverlay(msg.focusTabTitle, msg.awaySeconds, msg.snoozeDuration);
  } else if (msg.type === 'HIDE_OVERLAY') {
    hideOverlay();
  } else if (msg.type === 'SHOW_FOCUS_INDICATOR') {
    showFocusIndicator();
  } else if (msg.type === 'HIDE_FOCUS_INDICATOR') {
    hideFocusIndicator();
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
  emoji.textContent = '👀';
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

function showFocusIndicator() {
  if (!focusBar) {
    focusBar = document.createElement('div');
    focusBar.id = '__focus_bar__';
    Object.assign(focusBar.style, {
      position: 'fixed',
      top: '0', left: '0', right: '0',
      height: '4px',
      background: '#22c55e',
      zIndex: '2147483646', // one below the overlay
      pointerEvents: 'none',
    });
    document.documentElement.appendChild(focusBar);
  }

  applyFavicon();

  // SPAs like Google Docs continuously rewrite their favicon. Watch head for
  // any changes and ensure our link stays last (Chrome uses the last <link rel="icon">).
  if (!faviconObserver) {
    faviconObserver = new MutationObserver(() => {
      const link = document.getElementById('__focus_favicon__');
      if (!link) {
        applyFavicon();
      } else if (link !== document.head.lastElementChild) {
        document.head.appendChild(link); // move back to last position
      }
    });
    faviconObserver.observe(document.head, { childList: true, subtree: false });
  }
}

function applyFavicon() {
  let link = document.getElementById('__focus_favicon__');
  if (!link) {
    link = document.createElement('link');
    link.id = '__focus_favicon__';
    link.rel = 'icon';
    link.type = 'image/svg+xml';
  }
  link.href = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="%2322c55e"/><circle cx="16" cy="16" r="5" fill="white"/></svg>';
  document.head.appendChild(link); // append (or re-append) to ensure it's last
}

function hideFocusIndicator() {
  if (faviconObserver) { faviconObserver.disconnect(); faviconObserver = null; }
  if (focusBar) { focusBar.remove(); focusBar = null; }
  const link = document.getElementById('__focus_favicon__');
  if (link) link.remove();
}

function formatDuration(seconds) {
  seconds = Math.round(Math.max(0, seconds));
  if (seconds < 60) return seconds + 's';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? m + 'm ' + s + 's' : m + 'm';
}
