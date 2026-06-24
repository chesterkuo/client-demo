import { Select } from 'antd';
import { GlobalOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { localeNames, type Locale, getAvailableLocales } from '@/lib/i18n';

interface LanguageSelectorProps {
  /** Show all locales or only those with complete translations */
  showAllLocales?: boolean;
  /** Custom width */
  width?: number | string;
  /** Size of the selector */
  size?: 'small' | 'middle' | 'large';
  /** Variant style */
  variant?: 'outlined' | 'borderless' | 'filled';
}

/**
 * Language selector component for switching application locale
 * Integrates with AppContext to update locale globally
 */
export function LanguageSelector({
  showAllLocales = false,
  width = 140,
  size = 'middle',
  variant = 'outlined',
}: LanguageSelectorProps) {
  const { locale, setLocale, t } = useApp();

  // Get available locales (all or only complete)
  const availableLocales = showAllLocales
    ? (Object.keys(localeNames) as Locale[])
    : getAvailableLocales();

  return (
    <Select
      value={locale}
      onChange={(value: Locale) => setLocale(value)}
      style={{ width }}
      size={size}
      variant={variant}
      suffixIcon={<GlobalOutlined />}
      options={availableLocales.map((loc) => ({
        value: loc,
        label: (
          <span>
            {localeNames[loc]}
            {!getAvailableLocales().includes(loc) && (
              <span style={{ color: '#999', fontSize: 11, marginLeft: 4 }}>
                {t.common.betaLabel}
              </span>
            )}
          </span>
        ),
      }))}
    />
  );
}

export default LanguageSelector;
