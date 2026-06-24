/**
 * Locale Configuration
 * Defines all supported locales and their metadata
 */

// Supported locale types
export type Locale = 'en' | 'zh-TW' | 'zh-CN' | 'ja' | 'ko' | 'es' | 'fr' | 'de' | 'th' | 'pt' | 'vi' | 'tr' | 'id';

// List of all supported locales
export const locales: Locale[] = ['en', 'zh-TW', 'zh-CN', 'ja', 'ko', 'es', 'fr', 'de', 'th', 'pt', 'vi', 'tr', 'id'];

// Default locale
export const defaultLocale: Locale = 'zh-TW';

// Display names for each locale (in their native language)
export const localeNames: Record<Locale, string> = {
  'en': 'English',
  'zh-TW': '繁體中文',
  'zh-CN': '简体中文',
  'ja': '日本語',
  'ko': '한국어',
  'es': 'Español',
  'fr': 'Français',
  'de': 'Deutsch',
  'th': 'ไทย',
  'pt': 'Português',
  'vi': 'Tiếng Việt',
  'tr': 'Türkçe',
  'id': 'Bahasa Indonesia',
};

// Ant Design locale identifiers
export const antdLocaleMap: Record<Locale, string> = {
  'en': 'enUS',
  'zh-TW': 'zhTW',
  'zh-CN': 'zhCN',
  'ja': 'jaJP',
  'ko': 'koKR',
  'es': 'esES',
  'fr': 'frFR',
  'de': 'deDE',
  'th': 'thTH',
  'pt': 'ptBR',
  'vi': 'viVN',
  'tr': 'trTR',
  'id': 'idID',
};

// Browser locale to app locale mapping
export const browserLocaleMap: Record<string, Locale> = {
  'en': 'en',
  'en-US': 'en',
  'en-GB': 'en',
  'zh': 'zh-CN',
  'zh-TW': 'zh-TW',
  'zh-Hant': 'zh-TW',
  'zh-CN': 'zh-CN',
  'zh-Hans': 'zh-CN',
  'ja': 'ja',
  'ja-JP': 'ja',
  'ko': 'ko',
  'ko-KR': 'ko',
  'es': 'es',
  'es-ES': 'es',
  'es-MX': 'es',
  'fr': 'fr',
  'fr-FR': 'fr',
  'de': 'de',
  'de-DE': 'de',
  'th': 'th',
  'th-TH': 'th',
  'pt': 'pt',
  'pt-BR': 'pt',
  'pt-PT': 'pt',
  'vi': 'vi',
  'vi-VN': 'vi',
  'tr': 'tr',
  'tr-TR': 'tr',
  'id': 'id',
  'id-ID': 'id',
};

/**
 * Get locale from browser settings
 * @returns Detected locale or default locale
 */
export function getBrowserLocale(): Locale {
  if (typeof window === 'undefined') {
    return defaultLocale;
  }

  const browserLang = navigator.language || (navigator as any).userLanguage;

  // Try exact match first
  if (browserLocaleMap[browserLang]) {
    return browserLocaleMap[browserLang];
  }

  // Try language code only (e.g., 'en' from 'en-US')
  const langCode = browserLang.split('-')[0];
  if (browserLocaleMap[langCode]) {
    return browserLocaleMap[langCode];
  }

  return defaultLocale;
}

/**
 * Check if a locale is valid
 * @param locale - Locale to check
 * @returns Whether the locale is valid
 */
export function isValidLocale(locale: string): locale is Locale {
  return locales.includes(locale as Locale);
}
