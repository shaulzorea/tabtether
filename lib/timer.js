// lib/timer.js — canonical reference implementation used only for tests.
// Copies of formatDuration exist in background.js and content.js (service workers
// and content scripts cannot import CommonJS); keep them in sync manually.
const DEFAULT_SETTINGS = Object.freeze({
  stage2Delay: 120,
  stage3Delay: 300,
  snoozeDuration: 300,
  soundEnabled: false,
});

function formatDuration(seconds) {
  seconds = Math.round(Math.max(0, seconds));
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

function computeRemainingDelays(settings, elapsedSeconds) {
  return {
    stage2: Math.max(0, settings.stage2Delay - elapsedSeconds),
    stage3: Math.max(0, settings.stage3Delay - elapsedSeconds),
  };
}

function validateSettings(settings) {
  const delays = [settings.stage2Delay, settings.stage3Delay];
  if (delays.some(d => typeof d !== 'number' || isNaN(d) || d <= 0)) {
    return 'All stage delays must be positive numbers';
  }
  if (settings.stage2Delay >= settings.stage3Delay) {
    return 'Notification delay must be less than overlay delay';
  }
  return null;
}

module.exports = { DEFAULT_SETTINGS, formatDuration, computeRemainingDelays, validateSettings };
