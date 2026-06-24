/**
 * i18n Main Export
 * Consolidates all i18n functionality
 */

// Re-export types
export type { TranslationKeys } from './types';

// Re-export locale configuration
export {
  type Locale,
  locales,
  defaultLocale,
  localeNames,
  antdLocaleMap,
  browserLocaleMap,
  getBrowserLocale,
  isValidLocale,
} from './locales';

// Re-export utilities
export {
  interpolate,
  pluralize,
  formatDate,
  formatDateTime,
  formatNumber,
  formatPercent,
  formatRelativeTime,
} from './utils';

// Import English as the default/fallback (always loaded)
import { en } from './translations/en';
import type { TranslationKeys } from './types';
import type { Locale } from './locales';

// Cache for loaded translations
const translationCache: Partial<Record<Locale, TranslationKeys>> = {
  'en': en,
};

/**
 * Dynamic translation loaders for lazy loading
 * Each locale is loaded on-demand to reduce initial bundle size
 */
const translationLoaders: Record<Locale, () => Promise<TranslationKeys>> = {
  'en': () => Promise.resolve(en),
  'zh-TW': () => import('./translations/zh-TW').then(m => m.zhTW),
  'zh-CN': () => import('./translations/zh-CN').then(m => m.zhCN),
  'ja': () => import('./translations/ja').then(m => m.ja),
  'ko': () => import('./translations/ko').then(m => m.ko),
  'es': () => import('./translations/es').then(m => m.es),
  'fr': () => import('./translations/fr').then(m => m.fr),
  'de': () => import('./translations/de').then(m => m.de),
  'th': () => import('./translations/th').then(m => m.th),
  'pt': () => import('./translations/pt').then(m => m.pt),
  'vi': () => import('./translations/vi').then(m => m.vi),
  'tr': () => import('./translations/tr').then(m => m.tr),
  'id': () => import('./translations/id').then(m => m.id),
};

/**
 * Load translations for a specific locale (async/lazy)
 * Uses caching to avoid re-loading the same locale
 * @param locale - Locale to load translations for
 * @returns Promise resolving to translation keys
 */
export async function loadTranslations(locale: Locale): Promise<TranslationKeys> {
  // Return from cache if available
  if (translationCache[locale]) {
    return translationCache[locale]!;
  }

  try {
    const loader = translationLoaders[locale];
    if (!loader) {
      console.warn(`No loader for locale: ${locale}, falling back to English`);
      return en;
    }

    const translations = await loader();

    // Cache the loaded translations
    translationCache[locale] = translations;
    return translations;
  } catch (error) {
    console.error(`Failed to load translations for ${locale}:`, error);
    return en;
  }
}

/**
 * Get translations for a specific locale (sync)
 * Returns cached translations or English fallback
 * For initial render, use loadTranslations() for proper async loading
 * @param locale - Locale to get translations for
 * @returns Translation keys object
 */
export function getTranslations(locale: Locale): TranslationKeys {
  return translationCache[locale] || en;
}

/**
 * Preload translations for a locale without waiting
 * Useful for preloading likely-needed locales
 * @param locale - Locale to preload
 */
export function preloadTranslations(locale: Locale): void {
  if (!translationCache[locale]) {
    loadTranslations(locale).catch(() => {
      // Silently fail - will fall back to English when needed
    });
  }
}

/**
 * Check if translations for a locale are already loaded
 * @param locale - Locale to check
 * @returns Whether translations are cached
 */
export function isTranslationLoaded(locale: Locale): boolean {
  return !!translationCache[locale];
}

/**
 * Check if a locale has complete translations
 * @param locale - Locale to check
 * @returns Whether the locale has complete translations
 */
export function hasCompleteTranslations(locale: Locale): boolean {
  // All languages now have complete translations
  return true;
}

/**
 * Get available locales (with complete translations)
 * @returns Array of locales with complete translations
 */
export function getAvailableLocales(): Locale[] {
  return ['en', 'zh-TW', 'zh-CN', 'ja', 'ko', 'es', 'fr', 'de', 'th', 'pt', 'vi', 'tr', 'id'];
}
