import { useEffect, useState } from 'react';

import { useAuth } from 'contexts/AuthContext';

import { SIGNED_IN_CHECK_TIMEOUT_MS } from './constants';

/**
 * Whether the landing header should offer "Open inbox" instead of "Sign in".
 *
 * The landing pages are served by the app itself, so AuthProvider's own session
 * check (GET /users/me with the HttpOnly cookie) is the source of truth; no token
 * is read here. The signed-out buttons render first, and the check may swap them
 * only if it answers within SIGNED_IN_CHECK_TIMEOUT_MS. A 401 or a slow answer
 * leaves "Sign in".
 */
export function useIsSignedInForLanding(): boolean {
  const { user, loading } = useAuth();
  const [hasCheckTimedOut, setHasCheckTimedOut] = useState(false);

  useEffect(() => {
    if (!loading) {
      return undefined;
    }
    const timer = setTimeout(() => setHasCheckTimedOut(true), SIGNED_IN_CHECK_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [loading]);

  return Boolean(user) && !hasCheckTimedOut;
}
