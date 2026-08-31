import redactionPatterns from '../core/redactionPatterns.json' with { type: 'json' };

export type RedactResult = {
  text: string;
  redacted: boolean;
};

export function redactText(input: string): RedactResult {
  let result = input;
  let redacted = false;

  for (const { pattern, flags } of redactionPatterns) {
    const testRegex = new RegExp(pattern, flags);
    if (testRegex.test(result)) {
      redacted = true;
      const replaceRegex = new RegExp(pattern, flags);
      result = result.replace(replaceRegex, '[REDACTED]');
    }
  }

  return { text: result, redacted };
}

export function redactJsonSafely(data: unknown): { data: unknown; redacted: boolean } {
  const serialized = JSON.stringify(data, null, 2);
  const { text, redacted } = redactText(serialized);

  if (!redacted) {
    return { data, redacted: false };
  }

  try {
    return { data: JSON.parse(text), redacted: true };
  } catch {
    // Redaction broke JSON structure (e.g. matched inside an unquoted value).
    // Caller falls back to storing the redacted text instead of broken JSON.
    return { data: null, redacted: true };
  }
}
