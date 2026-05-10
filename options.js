// options.js
const DEFAULT_SETTINGS = {
  stage2Delay: 120,
  stage3Delay: 300,
  snoozeDuration: 300,
  soundEnabled: false,
};

async function load() {
  const stored = await chrome.storage.local.get('settings');
  const s = Object.assign({}, DEFAULT_SETTINGS, stored.settings || {});
  document.getElementById('stage2').value = s.stage2Delay;
  document.getElementById('stage3').value = s.stage3Delay;
  document.getElementById('snooze').value = s.snoozeDuration;
  document.getElementById('sound').checked = s.soundEnabled;
}

document.getElementById('saveBtn').addEventListener('click', async () => {
  const stage2 = parseInt(document.getElementById('stage2').value, 10);
  const stage3 = parseInt(document.getElementById('stage3').value, 10);
  const snooze = parseInt(document.getElementById('snooze').value, 10);
  const sound = document.getElementById('sound').checked;

  const errorEl = document.getElementById('errorMsg');
  const savedEl = document.getElementById('savedMsg');

  if ([stage2, stage3, snooze].some(v => isNaN(v) || v <= 0)) {
    errorEl.textContent = 'All delays must be positive numbers.';
    errorEl.style.display = 'block';
    savedEl.style.display = 'none';
    return;
  }

  if (stage2 >= stage3) {
    errorEl.textContent = 'Notification delay must be less than overlay delay.';
    errorEl.style.display = 'block';
    savedEl.style.display = 'none';
    return;
  }

  errorEl.style.display = 'none';
  await chrome.storage.local.set({
    settings: { stage2Delay: stage2, stage3Delay: stage3, snoozeDuration: snooze, soundEnabled: sound },
  });
  savedEl.style.display = 'block';
  setTimeout(() => { savedEl.style.display = 'none'; }, 2000);
});

load();
