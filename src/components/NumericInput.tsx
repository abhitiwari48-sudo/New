import React, { useEffect, useRef, useState } from 'react';
import {
  commitNumericDraft,
  formatNumericValue,
  isIntegerStep,
  sanitizeNumericDraft,
  tryParseLiveNumeric,
} from '../utils/numericInput';

export interface NumericInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    'type' | 'value' | 'onChange' | 'min' | 'max' | 'step'
  > {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
  onValueChange: (val: number) => void;
  /** Keep empty/invalid edits from firing; commits live only when valid & in range. */
  commitOnChange?: boolean;
  /** Select entire value on initial focus so typing replaces it cleanly instead of appending at the end. */
  selectOnFocus?: boolean;
}

/**
 * Controlled numeric input built for smooth desktop & mobile editing:
 * - Uses local string draft state while focused so Backspace, decimals ("2."),
 *   and multi-digit typing never snap back or move the cursor to the end.
 * - Uses type="text" + inputMode="decimal"|"numeric" for proper mobile keypad
 *   without browser number-input cursor/scroll bugs.
 * - Always left-aligned (LTR) so the start of the number stays visible.
 */
export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  min,
  max,
  step = 1,
  integer,
  onValueChange,
  commitOnChange = true,
  selectOnFocus = false,
  className = '',
  onFocus,
  onBlur,
  onKeyDown,
  disabled,
  ...rest
}) => {
  const isInt = integer ?? isIntegerStep(step);
  const allowNegative = min === undefined || min < 0;
  const allowDecimal = !isInt;

  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(() => formatNumericValue(value));
  const lastCommittedRef = useRef<number>(value);

  useEffect(() => {
    lastCommittedRef.current = value;
    if (!focused) {
      setDraft(formatNumericValue(value));
    }
  }, [value, focused]);

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setFocused(true);
    const nextDraft = formatNumericValue(value);
    setDraft(nextDraft);
    const input = e.currentTarget;
    if (selectOnFocus && !disabled) {
      // Defer one frame so mobile Chrome finishes placing focus before selecting all
      requestAnimationFrame(() => {
        if (document.activeElement === input) {
          try {
            input.select();
          } catch {
            // Ignore selection errors on unsupported environments
          }
        }
      });
    }
    onFocus?.(e);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = sanitizeNumericDraft(e.target.value, allowDecimal, allowNegative);
    setDraft(cleaned);
    if (commitOnChange) {
      const live = tryParseLiveNumeric(cleaned, { min, max, integer: isInt });
      if (live !== null && live !== lastCommittedRef.current) {
        lastCommittedRef.current = live;
        onValueChange(live);
      }
    }
  };

  const commit = (rawDraft: string) => {
    const nextVal = commitNumericDraft(rawDraft, lastCommittedRef.current, {
      min,
      max,
      integer: isInt,
    });
    setDraft(formatNumericValue(nextVal));
    if (nextVal !== lastCommittedRef.current) {
      lastCommittedRef.current = nextVal;
      onValueChange(nextVal);
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    setFocused(false);
    commit(draft);
    onBlur?.(e);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      commit(draft);
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      setDraft(formatNumericValue(lastCommittedRef.current));
      e.currentTarget.blur();
    }
    onKeyDown?.(e);
  };

  // Replace text-right with text-left so leading digits stay visible without horizontal scroll
  const normalizedClassName = className.includes('text-right')
    ? className.replace(/\btext-right\b/g, 'text-left')
    : className;

  return (
    <input
      {...rest}
      type="text"
      dir="ltr"
      inputMode={isInt ? 'numeric' : 'decimal'}
      autoComplete="off"
      spellCheck={false}
      disabled={disabled}
      value={focused ? draft : formatNumericValue(value)}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      className={`tabular-nums ${normalizedClassName}`}
    />
  );
};
