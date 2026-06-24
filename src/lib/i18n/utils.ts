import type { Locale } from './locales';

/**
 * Interpolate translation string with parameters
 * @param template - Translation string with {placeholders}
 * @param params - Object with parameter values
 * @returns Interpolated string
 *
 * @example
 * interpolate('Hello {name}, you have {count} messages', { name: 'John', count: 5 })
 * // Returns: 'Hello John, you have 5 messages'
 */
export function interpolate(
  template: string,
  params: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (_, key) => {
    const value = params[key];
    return value !== undefined ? String(value) : `{${key}}`;
  });
}

/**
 * Plural forms configuration for different locales
 * Most Asian languages don't have plural forms
 */
type PluralForms = {
  zero?: string;
  one: string;
  other: string;
};

/**
 * Get plural form based on count and locale
 * @param count - Number to determine plural form
 * @param forms - Object with plural form strings
 * @param locale - Current locale
 * @returns Appropriate plural form string
 *
 * @example
 * pluralize(0, { zero: 'No items', one: '1 item', other: '{count} items' }, 'en')
 * // Returns: 'No items'
 */
export function pluralize(
  count: number,
  forms: PluralForms,
  _locale: Locale
): string {
  // Handle zero case
  if (count === 0 && forms.zero !== undefined) {
    return forms.zero;
  }

  // Handle singular case (for languages that distinguish singular)
  if (count === 1) {
    return forms.one;
  }

  // Default to 'other' form
  return forms.other;
}

/**
 * Format date according to locale
 * @param date - Date to format
 * @param locale - Current locale
 * @param options - Intl.DateTimeFormat options
 * @returns Formatted date string
 */
export function formatDate(
  date: Date | string,
  locale: Locale,
  options?: Intl.DateTimeFormatOptions
): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;

  const localeMap: Record<Locale, string> = {
    'en': 'en-US',
    'zh-TW': 'zh-TW',
    'zh-CN': 'zh-CN',
    'ja': 'ja-JP',
    'ko': 'ko-KR',
    'es': 'es-ES',
    'fr': 'fr-FR',
    'de': 'de-DE',
    'th': 'th-TH',
    'pt': 'pt-BR',
    'vi': 'vi-VN',
    'tr': 'tr-TR',
    'id': 'id-ID',
  };

  // If dateStyle or timeStyle is provided, use them directly (they can't be mixed with other options)
  const finalOptions: Intl.DateTimeFormatOptions = (options?.dateStyle || options?.timeStyle)
    ? options
    : {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        ...options,
      };

  return new Intl.DateTimeFormat(localeMap[locale] || 'en-US', finalOptions).format(dateObj);
}

/**
 * Format number according to locale
 * @param num - Number to format
 * @param locale - Current locale
 * @param options - Intl.NumberFormat options
 * @returns Formatted number string
 */
export function formatNumber(
  num: number,
  locale: Locale,
  options?: Intl.NumberFormatOptions
): string {
  const localeMap: Record<Locale, string> = {
    'en': 'en-US',
    'zh-TW': 'zh-TW',
    'zh-CN': 'zh-CN',
    'ja': 'ja-JP',
    'ko': 'ko-KR',
    'es': 'es-ES',
    'fr': 'fr-FR',
    'de': 'de-DE',
    'th': 'th-TH',
    'pt': 'pt-BR',
    'vi': 'vi-VN',
    'tr': 'tr-TR',
    'id': 'id-ID',
  };

  return new Intl.NumberFormat(localeMap[locale] || 'en-US', options).format(num);
}

/**
 * Format percentage according to locale
 * @param value - Value to format as percentage (0-100 or 0-1)
 * @param locale - Current locale
 * @param isDecimal - Whether value is in decimal form (0-1)
 * @returns Formatted percentage string
 */
export function formatPercent(
  value: number,
  locale: Locale,
  isDecimal: boolean = false
): string {
  const num = isDecimal ? value : value / 100;
  return formatNumber(num, locale, { style: 'percent', maximumFractionDigits: 1 });
}

/**
 * Format date and time according to locale
 * @param date - Date to format
 * @param locale - Current locale
 * @param options - Intl.DateTimeFormat options (overrides defaults)
 * @returns Formatted date and time string
 *
 * @example
 * formatDateTime(new Date(), 'en') // "Jan 18, 2026, 10:30:45 AM"
 * formatDateTime(new Date(), 'zh-TW') // "2026年1月18日 上午10:30:45"
 */
export function formatDateTime(
  date: Date | string,
  locale: Locale,
  options?: Intl.DateTimeFormatOptions
): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;

  const localeMap: Record<Locale, string> = {
    'en': 'en-US',
    'zh-TW': 'zh-TW',
    'zh-CN': 'zh-CN',
    'ja': 'ja-JP',
    'ko': 'ko-KR',
    'es': 'es-ES',
    'fr': 'fr-FR',
    'de': 'de-DE',
    'th': 'th-TH',
    'pt': 'pt-BR',
    'vi': 'vi-VN',
    'tr': 'tr-TR',
    'id': 'id-ID',
  };

  const defaultOptions: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    ...options,
  };

  return new Intl.DateTimeFormat(localeMap[locale] || 'en-US', defaultOptions).format(dateObj);
}

/**
 * Format relative time (e.g., "2 minutes ago", "1 hour ago")
 * @param date - Date to format relative to now
 * @param locale - Current locale
 * @returns Formatted relative time string
 *
 * @example
 * formatRelativeTime(new Date(Date.now() - 60000), 'en') // "1 minute ago"
 * formatRelativeTime(new Date(Date.now() - 60000), 'zh-TW') // "1 分鐘前"
 */
export function formatRelativeTime(
  date: Date | string | null,
  locale: Locale
): string | null {
  if (!date) return null;

  const dateObj = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - dateObj.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  const localeMap: Record<Locale, string> = {
    'en': 'en-US',
    'zh-TW': 'zh-TW',
    'zh-CN': 'zh-CN',
    'ja': 'ja-JP',
    'ko': 'ko-KR',
    'es': 'es-ES',
    'fr': 'fr-FR',
    'de': 'de-DE',
    'th': 'th-TH',
    'pt': 'pt-BR',
    'vi': 'vi-VN',
    'tr': 'tr-TR',
    'id': 'id-ID',
  };

  const rtf = new Intl.RelativeTimeFormat(localeMap[locale] || 'en-US', {
    numeric: 'auto',
  });

  if (diffSecs < 60) {
    return rtf.format(-diffSecs, 'second');
  } else if (diffMins < 60) {
    return rtf.format(-diffMins, 'minute');
  } else if (diffHours < 24) {
    return rtf.format(-diffHours, 'hour');
  } else if (diffDays < 30) {
    return rtf.format(-diffDays, 'day');
  } else {
    // For older dates, show the actual date
    return formatDate(dateObj, locale);
  }
}
