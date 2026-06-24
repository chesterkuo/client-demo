import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback, useMemo } from 'react';
import {
  type Locale,
  type TranslationKeys,
  defaultLocale,
  isValidLocale,
  getBrowserLocale,
  getTranslations,
  loadTranslations,
  isTranslationLoaded,
  interpolate,
} from '../lib/i18n';
import api, { profileApi, licenseApi, permissionsApi, type FeaturePermission } from '../lib/api';
import { AUTH_CHANGED_EVENT, getStoredToken } from '../lib/auth/token-store';
import { ConfigProvider, theme as antdTheme, App } from 'antd';
import { StyleProvider } from '@ant-design/cssinjs';

// Ant Design locales
import zhTW from 'antd/locale/zh_TW';
import zhCN from 'antd/locale/zh_CN';
import enUS from 'antd/locale/en_US';
import jaJP from 'antd/locale/ja_JP';
import koKR from 'antd/locale/ko_KR';
import esES from 'antd/locale/es_ES';
import frFR from 'antd/locale/fr_FR';
import deDE from 'antd/locale/de_DE';
import thTH from 'antd/locale/th_TH';
import ptBR from 'antd/locale/pt_BR';
import viVN from 'antd/locale/vi_VN';
import trTR from 'antd/locale/tr_TR';
import idID from 'antd/locale/id_ID';

// Ant Design locale map
const antdLocales: Record<Locale, typeof enUS> = {
  'en': enUS,
  'zh-TW': zhTW,
  'zh-CN': zhCN,
  'ja': jaJP,
  'ko': koKR,
  'es': esES,
  'fr': frFR,
  'de': deDE,
  'th': thTH,
  'pt': ptBR,
  'vi': viVN,
  'tr': trTR,
  'id': idID,
};

type Theme = 'light' | 'dark' | 'auto';

interface AppContextType {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: TranslationKeys;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  isDark: boolean;
  // Loading state for translations
  isLoadingTranslations: boolean;
  // Utility functions
  interpolate: typeof interpolate;
  // License state
  licenseFeatures: Record<string, boolean>;
  refreshLicense: () => Promise<void>;
  // Feature permissions state
  featurePermissions: Record<string, FeaturePermission>;
  refreshPermissions: () => Promise<void>;
  canAccessFeature: (feature: string) => boolean;
  // T1 multi-tenant: user's tenant memberships + active selection.
  // `activeTenantId` is resolved from the hostname against the user's
  // memberships; there is no in-app switch affordance.
  activeTenantId: string | null;
  tenantMemberships: Array<{ id: string; name: string; role: string; subdomain?: string }>;
  isTenantAdminBypass: boolean;
  // Derived from `tenantMemberships` + `activeTenantId`. Null when on the
  // apex host (no active tenant scope) or when the membership list has not
  // yet loaded.
  tenantRole: string | null;
  // Hostname-derived tenant context. Apex host (e.g. `localhost`,
  // `insightvex.io`) is the platform admin surface; subdomains map to a
  // single tenant context inferred from `window.location.hostname`.
  isApexHost: boolean;
  hostnameSubdomain: string;
}

// PR8 sentinel values for `hostnameSubdomain`.
const APEX_SENTINEL = '__apex__';
const UNKNOWN_SENTINEL = '__unknown__';

/**
 * Derive the tenant subdomain from `window.location.hostname` at module load.
 *
 * Behaviour matches the server-side host resolver (PR5): the apex host serves
 * the platform admin UI, any `<sub>.<apex>` host serves the tenant matching
 * `<sub>`, and any other host (legacy IP address, raw cluster URL, etc.) is
 * treated as unknown so the UI can decide how to degrade.
 */
function deriveTenantFromHostname(): { subdomain: string; isApex: boolean } {
  if (typeof window === 'undefined') {
    return { subdomain: APEX_SENTINEL, isApex: true };
  }
  const rawApex = (import.meta.env.VITE_APEX_HOST as string | undefined) || 'localhost';
  const apex = rawApex.split(':')[0].toLowerCase();
  const hostname = window.location.hostname.split(':')[0].toLowerCase();

  if (hostname === apex) {
    return { subdomain: APEX_SENTINEL, isApex: true };
  }
  const suffix = `.${apex}`;
  if (hostname.endsWith(suffix)) {
    const sub = hostname.slice(0, -suffix.length);
    // Defensive: empty or multi-segment subdomains fall through to the
    // "unknown" bucket rather than guessing.
    if (sub && !sub.includes('.')) {
      return { subdomain: sub, isApex: false };
    }
  }
  return { subdomain: UNKNOWN_SENTINEL, isApex: false };
}

export { deriveTenantFromHostname, APEX_SENTINEL, UNKNOWN_SENTINEL };

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  // Initialize state from localStorage (client-side only)
  const [locale, setLocaleState] = useState<Locale>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('locale');
      if (saved && isValidLocale(saved)) {
        return saved;
      }
      // Fall back to the user's browser/OS language before the hard-coded
      // default — matters most for anonymous WebChat (`/chat/:tenantSlug`)
      // visitors who never hit the dashboard locale switcher.
      return getBrowserLocale();
    }
    return defaultLocale;
  });

  // Translation state with lazy loading
  const [translations, setTranslations] = useState<TranslationKeys>(() => getTranslations(locale));
  const [isLoadingTranslations, setIsLoadingTranslations] = useState(!isTranslationLoaded(locale));

  const [theme, setThemeState] = useState<Theme>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme') as Theme;
      if (saved === 'light' || saved === 'dark' || saved === 'auto') {
        return saved;
      }
    }
    return 'dark';
  });

  const [isDark, setIsDark] = useState(() => {
    if (typeof window !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });

  // Handle theme changes
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updateTheme = () => {
      let shouldBeDark = false;

      if (theme === 'dark') {
        shouldBeDark = true;
      } else if (theme === 'auto') {
        shouldBeDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      }

      setIsDark(shouldBeDark);

      // Update document class and data-theme attribute for dark mode
      if (shouldBeDark) {
        document.documentElement.classList.add('dark');
        document.documentElement.setAttribute('data-theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.setAttribute('data-theme', 'light');
      }
    };

    updateTheme();

    // Listen for system theme changes when in auto mode
    if (theme === 'auto') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => updateTheme();
      mediaQuery.addEventListener('change', handler);
      return () => mediaQuery.removeEventListener('change', handler);
    }
  }, [theme]);

  // Load translations when locale changes
  useEffect(() => {
    let isMounted = true;

    const load = async () => {
      if (!isTranslationLoaded(locale)) {
        setIsLoadingTranslations(true);
      }

      try {
        const loaded = await loadTranslations(locale);
        if (isMounted) {
          setTranslations(loaded);
          setIsLoadingTranslations(false);
        }
      } catch (error) {
        console.error('Failed to load translations:', error);
        if (isMounted) {
          setIsLoadingTranslations(false);
        }
      }
    };

    load();

    return () => {
      isMounted = false;
    };
  }, [locale]);

  const setLocale = useCallback((newLocale: Locale) => {
    setLocaleState(newLocale);
    if (typeof window !== 'undefined') {
      localStorage.setItem('locale', newLocale);
      // Update html lang attribute
      document.documentElement.lang = newLocale;

      // Sync with backend (non-blocking, silent fail if not logged in)
      profileApi.updateLocale(newLocale).catch(() => {
        // Silently ignore - user might not be logged in
      });
    }
  }, []);

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
    if (typeof window !== 'undefined') {
      localStorage.setItem('theme', newTheme);
    }
  };

  // PR9: one-shot cleanup of legacy localStorage keys. PR8 cut the client
  // over to hostname-based tenant resolution, but existing browsers may still
  // hold `currentWorkspace` JSON blobs and `activeTenantId` strings written
  // by older builds. Removing them on first mount eliminates orphan-data
  // drift for any code that grep-discovers the keys later.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem('currentWorkspace');
    localStorage.removeItem('activeTenantId');
  }, []);

  // License features state
  const [licenseFeatures, setLicenseFeatures] = useState<Record<string, boolean>>({});

  const refreshLicense = useCallback(async () => {
    try {
      const response = await licenseApi.getStatus();
      const data = response.data?.data || response.data;
      if (data?.features && typeof data.features === 'object') {
        setLicenseFeatures(data.features);
      }
    } catch (error) {
      // Silently ignore - license endpoint may not be available
      console.debug('License status fetch failed:', error);
    }
  }, []);

  // Feature permissions state
  const [featurePermissions, setFeaturePermissions] = useState<Record<string, FeaturePermission>>({});

  const refreshPermissions = useCallback(async () => {
    try {
      const response = await permissionsApi.getMyPermissions();
      const data = response.data?.data || response.data;
      if (data && typeof data === 'object') {
        setFeaturePermissions(data as Record<string, FeaturePermission>);
      }
    } catch (error) {
      console.debug('Feature permissions fetch failed:', error);
    }
  }, []);

  const canAccessFeature = useCallback((feature: string): boolean => {
    // Check if user is admin FIRST (synchronous, no API dependency).
    // PR9.4a: also recognise the new `platform_admin` role alongside legacy
    // `admin`/`supervisor` so the multi-tenant cutover stays forwards-compatible.
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        const roles: string[] = user.role
          ? [user.role]
          : Array.isArray(user.roles)
            ? user.roles.map((r: { name?: string }) => r?.name).filter(Boolean)
            : [];
        if (roles.some((r) => r === 'supervisor' || r === 'admin' || r === 'platform_admin')) {
          return true;
        }
      }
    } catch { /* ignore */ }

    // License-gated features must also pass license check
    const licenseGated = ['docreview', 'listenme', 'channelvex', 'messaging'];
    if (licenseGated.includes(feature) && !licenseFeatures[feature]) return false;

    // Check feature permission
    return featurePermissions[feature]?.canView ?? false;
  }, [licenseFeatures, featurePermissions]);

  // T1 multi-tenant: `activeTenantId` is resolved from the current hostname
  // against the user's tenant memberships returned by `/api/v1/me/tenants`.
  // The browser is on a tenant subdomain (or the apex), so the tenant
  // identity is implicit from URL — there is no in-app "switch tenant"
  // affordance.
  const [hostnameContext] = useState(() => deriveTenantFromHostname());
  const [activeTenantId, setActiveTenantIdInState] = useState<string | null>(null);
  const [tenantMemberships, setTenantMemberships] = useState<
    Array<{ id: string; name: string; role: string; subdomain?: string }>
  >([]);
  const [isTenantAdminBypass, setIsTenantAdminBypass] = useState(false);

  // Derived: role of the current user in the active tenant. Null on apex host
  // or before memberships have loaded.
  const tenantRole = useMemo<string | null>(() => {
    if (!activeTenantId) return null;
    return tenantMemberships.find((t) => t.id === activeTenantId)?.role ?? null;
  }, [activeTenantId, tenantMemberships]);

  const refreshTenantMemberships = useCallback(async () => {
    try {
      const response = await api.get('/v1/me/tenants');
      const payload = response.data?.data ?? response.data ?? {};
      const tenants: Array<{ id: string; name: string; role: string; subdomain?: string }> =
        payload.tenants ?? [];
      setTenantMemberships(tenants);
      setIsTenantAdminBypass(Boolean(payload.isAdminBypass));

      if (hostnameContext.isApex) {
        // Platform admin context — no tenant scope.
        setActiveTenantIdInState(null);
        return;
      }
      const match = tenants.find(
        (t) => t.subdomain && t.subdomain.toLowerCase() === hostnameContext.subdomain,
      );
      if (match) {
        setActiveTenantIdInState(match.id);
      } else {
        setActiveTenantIdInState(null);
        if (hostnameContext.subdomain !== UNKNOWN_SENTINEL) {
          console.warn(
            '[AppContext] subdomain "%s" has no matching tenant membership',
            hostnameContext.subdomain,
          );
        }
      }
    } catch (error) {
      console.debug('[AppContext] failed to load tenant memberships', error);
    }
  }, [hostnameContext]);

  // Auth token mirrored into state so login/logout transitions inside the SPA
  // trigger a re-fetch of license/permissions/memberships. `localStorage` does
  // not fire `storage` events on the same tab, so the auth-flow callers
  // dispatch a custom `auth-changed` event via `lib/auth/token-store`.
  const [authToken, setAuthToken] = useState<string | null>(() => getStoredToken());

  useEffect(() => {
    const sync = () => setAuthToken(getStoredToken());
    window.addEventListener(AUTH_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(AUTH_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  // Fetch license, permissions, and tenant memberships when the auth token
  // becomes available, and clear them when it goes away.
  useEffect(() => {
    if (authToken) {
      refreshLicense();
      refreshPermissions();
      refreshTenantMemberships();
    } else {
      setLicenseFeatures({});
      setFeaturePermissions({});
      setTenantMemberships([]);
      setIsTenantAdminBypass(false);
    }
  }, [authToken, refreshLicense, refreshPermissions, refreshTenantMemberships]);

  // Use loaded translations (from state, not sync getter)
  const t = translations;

  // Ant Design locale
  const antdLocale = antdLocales[locale] || enUS;

  // Ant Design theme with Inter font
  const antdThemeConfig = {
    algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: '#1890ff',
      borderRadius: 6,
      // Typography - Inter font family
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif",
      fontFamilyCode: "'JetBrains Mono', 'Fira Code', 'Consolas', 'Monaco', monospace",
    },
  };

  // Mirror of server's TENANT_SCOPED_FEATURES (server/src/lib/auth/tenant-scoped-features.ts).
  // tenant_admin gets implicit canView on these in their own subdomain — matches
  // the server's requireFeaturePermission bypass so the page guard doesn't deny a
  // request the API would happily allow.
  const TENANT_SCOPED_FEATURES = [
    'ai_chat', 'docreview', 'channelvex', 'knowledge_base',
    'listenme', 'insightvex_query', 'analytics', 'messaging',
  ];
  const canAccessFeatureWithTenantAdmin = useCallback((feature: string): boolean => {
    if (
      tenantRole === 'tenant_admin' &&
      !hostnameContext.isApex &&
      TENANT_SCOPED_FEATURES.includes(feature)
    ) {
      // License must still permit the feature for the tenant.
      const licenseGated = ['docreview', 'listenme', 'channelvex', 'messaging'];
      if (licenseGated.includes(feature) && !licenseFeatures[feature]) return false;
      return true;
    }
    return canAccessFeature(feature);
  }, [tenantRole, hostnameContext.isApex, licenseFeatures, canAccessFeature]);

  return (
    <AppContext.Provider value={{ locale, setLocale, t, theme, setTheme, isDark, isLoadingTranslations, interpolate, licenseFeatures, refreshLicense, featurePermissions, refreshPermissions, canAccessFeature: canAccessFeatureWithTenantAdmin, activeTenantId, tenantMemberships, isTenantAdminBypass, tenantRole, isApexHost: hostnameContext.isApex, hostnameSubdomain: hostnameContext.subdomain }}>
      <StyleProvider hashPriority="high">
        <ConfigProvider locale={antdLocale} theme={antdThemeConfig}>
          <App>
            {children}
          </App>
        </ConfigProvider>
      </StyleProvider>
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}
