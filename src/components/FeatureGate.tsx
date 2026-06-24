import type { ReactNode } from 'react';
import { useApp } from '@/contexts/AppContext';
import NoPermission from '@/pages/dashboard/components/NoPermission';

interface FeatureGateProps {
  feature: string;
  children: ReactNode;
  fallback?: ReactNode;
}

/**
 * License sub-flag gate. Renders `children` only when
 * `canAccessFeature(feature)` is true; otherwise renders `fallback`
 * (defaults to <NoPermission />).
 *
 * While license/permission data is still loading we render nothing to
 * avoid a fallback flash for users who will pass the check once data
 * arrives. Admins short-circuit synchronously in `canAccessFeature` so
 * they never see the loading state.
 */
export function FeatureGate({ feature, children, fallback }: FeatureGateProps) {
  const { canAccessFeature, licenseFeatures, featurePermissions } = useApp();

  const hasToken =
    typeof window !== 'undefined' && Boolean(localStorage.getItem('token'));
  const stillLoading =
    hasToken &&
    Object.keys(licenseFeatures).length === 0 &&
    Object.keys(featurePermissions).length === 0;

  if (canAccessFeature(feature)) {
    return <>{children}</>;
  }

  if (stillLoading) {
    return null;
  }

  return <>{fallback ?? <NoPermission />}</>;
}
