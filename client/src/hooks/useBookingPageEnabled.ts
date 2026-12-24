import { useEffect, useState } from 'react';
import axios from 'axios';

import { API_URL } from 'config/api';

/**
 * Whether the signed-in user's public booking page is turned on (Settings →
 * Scheduling). Counts as on until it has loaded, and if loading fails.
 */
export function useBookingPageEnabled(): boolean {
  const [isEnabled, setIsEnabled] = useState(true);

  useEffect(() => {
    let isCurrent = true;
    axios
      .get(`${API_URL}/scheduling-preferences`)
      .then(response => {
        if (isCurrent) {
          setIsEnabled(response.data?.bookingPageEnabled !== false);
        }
      })
      .catch(() => {});
    return () => {
      isCurrent = false;
    };
  }, []);

  return isEnabled;
}
