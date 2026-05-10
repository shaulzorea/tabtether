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

  test('negative or fractional input is clamped and rounded', () => {
    expect(formatDuration(-5)).toBe('0s');
    expect(formatDuration(90.7)).toBe('1m 31s');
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

  test('non-positive delay returns error', () => {
    expect(validateSettings({ stage1Delay: 0, stage2Delay: 120, stage3Delay: 300 })).toMatch(/positive/);
  });

  test('NaN delay returns error', () => {
    expect(validateSettings({ stage1Delay: NaN, stage2Delay: 120, stage3Delay: 300 })).toMatch(/positive/);
  });
});
