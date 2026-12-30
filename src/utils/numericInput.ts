export interface NumericInputOptions {
  min?: number;
  max?: number;
  integer?: boolean;
}

export function isIntegerStep(step?: number): boolean {
  return step !== undefined && Number.isFinite(step) && Math.floor(step) === step;
}

/**
 * Cleans raw keyboard input while keeping intermediate editing states intact
 * (e.g. "", ".", "0.", "12.", "-", "-.") so mobile/desktop users can delete
 * or retype freely without the cursor jumping or snapping back.
 */
export function sanitizeNumericDraft(
  raw: string,
  allowDecimal: boolean,
  allowNegative: boolean
): string {
  // Normalize comma decimal separators (common on some mobile keyboards)
  const normalized = raw.replace(/,/g, '.');
  let out = '';
  let hasDot = false;
  let hasMinus = false;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch >= '0' && ch <= '9') {
      out += ch;
    } else if (ch === '.' && allowDecimal && !hasDot) {
      hasDot = true;
      out += ch;
    } else if (ch === '-' && allowNegative && !hasMinus && out.length === 0) {
      hasMinus = true;
      out += ch;
    }
  }
  return out;
}

/**
 * Returns a live finite number to commit immediately while typing ONLY when the
 * draft is complete (not empty, not "-", not ending in ".") and already inside
 * [min, max]. Out-of-range intermediate values (e.g. typing "2" on the way to
 * "20" when min=5) wait until blur/Enter so typing is never interrupted.
 */
export function tryParseLiveNumeric(
  draft: string,
  options: NumericInputOptions = {}
): number | null {
  const trimmed = draft.trim();
  if (
    trimmed === '' ||
    trimmed === '-' ||
    trimmed === '.' ||
    trimmed === '-.' ||
    trimmed.endsWith('.')
  ) {
    return null;
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return null;

  const value = options.integer ? Math.round(parsed) : parsed;
  if (options.min !== undefined && value < options.min) return null;
  if (options.max !== undefined && value > options.max) return null;
  return value;
}

/**
 * Finalizes a numeric draft on blur or Enter: parses, optionally rounds to
 * integer, clamps to [min, max], and falls back to the previous valid value
 * if left empty or invalid.
 */
export function commitNumericDraft(
  draft: string,
  fallback: number,
  options: NumericInputOptions = {}
): number {
  const trimmed = draft.trim();
  if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') {
    return fallback;
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return fallback;

  let value = options.integer ? Math.round(parsed) : parsed;
  if (options.min !== undefined) value = Math.max(options.min, value);
  if (options.max !== undefined) value = Math.min(options.max, value);
  return value;
}

export function formatNumericValue(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '';
  return String(value);
}
