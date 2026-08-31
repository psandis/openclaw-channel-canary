import { describe, expect, it } from 'vitest';
import { redactJsonSafely, redactText } from '../src/utils/redact.js';

describe('redactText', () => {
  it('redacts an email address', () => {
    const result = redactText('contact: petri.sandholm@gmail.com for support');
    expect(result.redacted).toBe(true);
    expect(result.text).not.toContain('petri.sandholm@gmail.com');
    expect(result.text).toContain('[REDACTED]');
  });

  it('redacts an E.164 phone-like target', () => {
    const result = redactText('target": "+15555550123"');
    expect(result.redacted).toBe(true);
    expect(result.text).not.toContain('+15555550123');
  });

  it('redacts a Bearer token', () => {
    const result = redactText('Authorization: Bearer abc123XYZ.token-value');
    expect(result.redacted).toBe(true);
    expect(result.text).not.toContain('abc123XYZ.token-value');
  });

  it('does not touch a plain timestamp (no leading +)', () => {
    const result = redactText('"ts": 1788187244506');
    expect(result.redacted).toBe(false);
    expect(result.text).toContain('1788187244506');
  });

  it('leaves clean text untouched', () => {
    const result = redactText('{"ok": true, "channels": {}}');
    expect(result.redacted).toBe(false);
    expect(result.text).toBe('{"ok": true, "channels": {}}');
  });
});

describe('redactJsonSafely', () => {
  it('redacts a quoted phone target inside JSON and keeps it parseable', () => {
    const input = { target: '+15555550123', ok: true };
    const result = redactJsonSafely(input);
    expect(result.redacted).toBe(true);
    expect(result.data).toEqual({ target: '[REDACTED]', ok: true });
  });

  it('leaves JSON with no sensitive data unchanged', () => {
    const input = { ok: true, channels: {} };
    const result = redactJsonSafely(input);
    expect(result.redacted).toBe(false);
    expect(result.data).toEqual(input);
  });

  it('does not redact an unquoted numeric timestamp field', () => {
    const input = { ts: 1788187244506, ok: true };
    const result = redactJsonSafely(input);
    expect(result.redacted).toBe(false);
    expect(result.data).toEqual(input);
  });
});
