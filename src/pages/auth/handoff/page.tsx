import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Spin, Result, Button } from 'antd';

import { useApp } from '@/contexts/AppContext';
import { authApi } from '@/lib/api';
import { setAuthSession } from '@/lib/auth/token-store';
import {
  parseHandoffFragment,
  stripFragment,
} from '@/lib/auth/handoff-fragment';

/**
 * PR10 Task 4 — `/auth/handoff` landing page.
 *
 * Receives a one-time handoff token in the URL fragment (`#token=<base64url>`),
 * exchanges it via `POST /api/auth/handoff/exchange` for a tenant-scoped JWT,
 * stores the JWT + user in localStorage, then redirects to `/dashboard`.
 *
 * The fragment is stripped as early as possible:
 *   1. inline `<script>` in `index.html` runs before any module → stashes the
 *      token on `window.__pr10HandoffToken` and calls `history.replaceState`,
 *   2. this component re-runs `stripFragment()` as belt-and-suspenders.
 *
 * NOT wrapped in `<PublicRoute>` — the typical caller is an already-authed
 * platform admin coming from the apex workspace page; the exchange MUST run
 * before any redirect to `/dashboard`.
 */

interface HandoffSuccessPayload {
  token: string;
  user: {
    id: string;
    email: string;
    name: string | null;
    emailVerified: boolean;
    roles: Array<{
      id: string;
      name: string;
      displayName: string;
      description: string | null;
    }>;
  };
  tenant: { id: string; name: string; subdomain: string };
}

/** Server `sendSuccess` envelope. `response.data` from axios is this body. */
interface ExchangeResponseBody {
  success: boolean;
  data?: HandoffSuccessPayload;
}

declare global {
  interface Window {
    __pr10HandoffToken?: string;
  }
}

type FailureReason = 'expired' | 'generic';

export default function HandoffPage() {
  const { t, isDark } = useApp();
  const navigate = useNavigate();
  const [failure, setFailure] = useState<FailureReason | null>(null);

  useEffect(() => {
    let cancelled = false;

    // Prefer the early-strip token stashed by the inline script in index.html;
    // fall back to parsing window.location.hash if the script didn't run
    // (extension blocked, test env, manual nav). Always strip again for safety.
    const earlyToken =
      typeof window !== 'undefined' ? window.__pr10HandoffToken : undefined;
    let token: string | null = null;
    if (earlyToken) {
      // Validate even the early-strip path — defence in depth.
      token = parseHandoffFragment(`#token=${earlyToken}`);
      try {
        delete window.__pr10HandoffToken;
      } catch {
        // Property was defined non-writable; best-effort clear by overwrite.
        window.__pr10HandoffToken = undefined;
      }
    } else if (typeof window !== 'undefined') {
      token = parseHandoffFragment(window.location.hash);
    }
    stripFragment();

    // Missing/tampered fragment → "expired" message (the link itself is bad).
    if (!token) {
      setFailure('expired');
      return;
    }

    (async () => {
      try {
        const response = await authApi.exchangeHandoff(token);
        if (cancelled) return;
        const body = response.data as ExchangeResponseBody;
        const payload = body?.success ? body.data : undefined;
        if (!payload || !payload.token || !payload.user) {
          // Server said success but the body is malformed — treat as expired.
          setFailure('expired');
          return;
        }
        setAuthSession(payload.token, payload.user);
        navigate('/dashboard', { replace: true });
      } catch {
        // Network error or non-2xx — generic "try again" surface.
        if (!cancelled) setFailure('generic');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const containerStyle: React.CSSProperties = {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: isDark ? '#141414' : '#f5f5f5',
    padding: '20px',
  };

  if (failure) {
    const title =
      failure === 'generic'
        ? t.auth?.handoff?.errorGeneric ||
          'Unable to enter workspace. Please try again.'
        : t.auth?.handoff?.errorExpired ||
          'This handoff link has expired. Please return to your workspace and try again.';
    return (
      <div style={containerStyle}>
        <Result
          status="warning"
          title={title}
          extra={
            <Button type="primary" onClick={() => navigate('/workspace')}>
              {t.auth?.handoff?.retry || 'Return to workspace'}
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      <div style={{ textAlign: 'center' }}>
        <Spin size="large" />
        <div style={{ marginTop: 16 }}>
          {t.auth?.handoff?.loading || 'Entering workspace...'}
        </div>
      </div>
    </div>
  );
}
