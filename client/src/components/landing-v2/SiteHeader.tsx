import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { captureEvent } from 'utils/posthog';

import { ANALYTICS_EVENTS } from 'constants/analytics-events';
import { ROUTE_INBOX } from 'constants/strings';

import { PRICING_SECTION_ID, SIGNUP_PATH } from './constants';
import { useIsSignedInForLanding } from './useIsSignedInForLanding';

const NAV_LINKS = [
  { anchor: '#how', labelKey: 'howItWorks' },
  { anchor: '#who', labelKey: 'whoItsFor' },
  { anchor: '#compare', labelKey: 'compare' },
  { anchor: '#security', labelKey: 'security' },
  { anchor: `#${PRICING_SECTION_ID}`, labelKey: 'pricing' },
  { anchor: '#faq', labelKey: 'faq' },
] as const;

/** Both button sets stay mounted in one grid cell, so the header is always as wide
 * as the wider set and swapping them can't shift the nav. The hidden set is out of
 * the tab order and the accessibility tree. */
function buttonSetProps(isActive: boolean) {
  return isActive
    ? { className: 'nav-cta' }
    : { className: 'nav-cta is-inactive', 'aria-hidden': true, inert: true };
}

export const SiteHeader: React.FC = () => {
  const { t } = useTranslation();
  const isSignedIn = useIsSignedInForLanding();
  return (
    <header className="site">
      <div className="wrap row">
        <a className="brand" href="#top">
          <span className="brand-mark" aria-hidden="true">
            <img src="/landing/bearlymail-mark.svg" alt="" />
          </span>
          <span>{t('landing.v2.header.brand')}</span>
        </a>
        <nav className="nav">
          {NAV_LINKS.map(link => (
            <a key={link.anchor} href={link.anchor}>
              {t(`landing.v2.header.nav.${link.labelKey}`)}
            </a>
          ))}
        </nav>
        <div className="nav-cta-slot">
          <div {...buttonSetProps(!isSignedIn)}>
            <a className="btn btn-ghost" href={SIGNUP_PATH}>
              {t('landing.v2.header.signIn')}
            </a>
            <a
              className="btn btn-outline"
              href={SIGNUP_PATH}
              onClick={() => captureEvent(ANALYTICS_EVENTS.LANDING_SIGN_UP_CLICKED)}
            >
              {t('landing.v2.cta.getStarted')}
            </a>
          </div>
          <div {...buttonSetProps(isSignedIn)}>
            <Link className="btn btn-outline" to={ROUTE_INBOX}>
              {t('landing.v2.header.openInbox')}
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
};
