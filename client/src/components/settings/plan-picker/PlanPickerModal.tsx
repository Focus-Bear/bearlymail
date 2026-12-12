import React from 'react';
import { useTranslation } from 'react-i18next';
import { VolumeUsage } from 'queries/useOrgUsage';
import { PlanTier, usePlanTiers } from 'queries/usePlanTiers';
import { theme } from 'theme/theme';

import { UPGRADE_MAILTO_HREF } from 'components/settings/plan-picker/planPicker.constants';
import { PlanTierCard } from 'components/settings/plan-picker/PlanTierCard';
import { useBillingPortal } from 'components/settings/plan-picker/useBillingPortal';
import {
  PHASE_REDIRECTING,
  usePlanPurchase,
} from 'components/settings/plan-picker/usePlanPurchase';
import { OPACITY_HALF, Z_INDEX_MODAL_OVERLAY } from 'constants/numbers';

const PLAN_STATUS_ACTIVE = 'active';
const DISABLED_OPACITY = 0.6;

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: `rgba(0, 0, 0, ${OPACITY_HALF})`,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: Z_INDEX_MODAL_OVERLAY,
  padding: '24px',
};

const panelStyle: React.CSSProperties = {
  backgroundColor: theme.colors.background.paper,
  borderRadius: '12px',
  padding: '24px',
  maxWidth: '640px',
  width: '100%',
  boxShadow: theme.shadows.xl,
  maxHeight: '90vh',
  overflowY: 'auto',
};

const titleRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: '16px',
};

const titleStyle: React.CSSProperties = {
  fontSize: '18px',
  fontWeight: 600,
  color: theme.colors.text.primary,
  margin: 0,
};

const closeButtonStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  fontSize: '20px',
  cursor: 'pointer',
  color: theme.colors.text.secondary,
  lineHeight: 1,
};

const cardsRowStyle: React.CSSProperties = {
  display: 'flex',
  gap: '12px',
  flexWrap: 'wrap',
  alignItems: 'stretch',
};

const noteStyle: React.CSSProperties = {
  fontSize: '13px',
  color: theme.colors.text.secondary,
  marginTop: '16px',
  marginBottom: 0,
};

const actionButtonStyle: React.CSSProperties = {
  backgroundColor: theme.colors.primary.main,
  color: theme.colors.common.white,
  border: 'none',
  borderRadius: '6px',
  padding: '8px 12px',
  fontSize: '14px',
  fontWeight: 600,
  cursor: 'pointer',
};

const mailtoLinkStyle: React.CSSProperties = {
  ...actionButtonStyle,
  display: 'inline-block',
  textAlign: 'center',
  textDecoration: 'none',
};

interface PlanPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  volumeUsage?: VolumeUsage;
  /** True when the current user may buy in-app (org owner or admin). */
  canPurchase: boolean;
  /** True for org members without billing rights — tiers render read-only with a hint. */
  showMemberNote: boolean;
}

/**
 * Modal listing the purchasable volume tiers. Owners/admins get a "Choose plan"
 * button that opens Stripe Hosted Checkout; users without an org to bill fall
 * back to a contact-us mailto; plain members see the tiers read-only with an
 * "ask your org owner" note.
 */
export const PlanPickerModal: React.FC<PlanPickerModalProps> = ({
  isOpen,
  onClose,
  volumeUsage,
  canPurchase,
  showMemberNote,
}) => {
  const { t } = useTranslation();
  const { data: tiers, isLoading, isError } = usePlanTiers(isOpen);
  const { phase, purchasingTierId, startPurchase } = usePlanPurchase();
  const { isOpening: isOpeningBillingPortal, openBillingPortal } = useBillingPortal();

  if (!isOpen) {
    return null;
  }

  const inAppCheckout = canPurchase;
  // A second Checkout would start a second subscription alongside the first.
  const changesGoThroughPortal = inAppCheckout && volumeUsage?.hasStripeSubscription === true;
  const currentTierId = volumeUsage?.planStatus === PLAN_STATUS_ACTIVE ? volumeUsage.tier : undefined;

  const renderAction = (tier: PlanTier): React.ReactNode => {
    if (showMemberNote) {
      return null;
    }
    if (!inAppCheckout) {
      return (
        <a href={UPGRADE_MAILTO_HREF} style={mailtoLinkStyle}>
          {t('team.settings.planPicker.contactUs')}
        </a>
      );
    }
    if (tier.id === currentTierId) {
      return (
        <button style={{ ...actionButtonStyle, opacity: DISABLED_OPACITY, cursor: 'default' }} disabled>
          {t('team.settings.planPicker.currentPlan')}
        </button>
      );
    }
    if (changesGoThroughPortal) {
      return (
        <button
          style={{ ...actionButtonStyle, opacity: isOpeningBillingPortal ? DISABLED_OPACITY : 1 }}
          disabled={isOpeningBillingPortal}
          onClick={openBillingPortal}
          data-testid={`plan-manage-billing-${tier.id}`}
        >
          {isOpeningBillingPortal
            ? t('team.settings.planPicker.openingBillingPortal')
            : t('team.settings.planPicker.manageBilling')}
        </button>
      );
    }
    const isBusy = phase === PHASE_REDIRECTING;
    return (
      <button
        style={{ ...actionButtonStyle, opacity: isBusy ? DISABLED_OPACITY : 1 }}
        disabled={isBusy}
        onClick={() => startPurchase(tier.id)}
        data-testid={`plan-choose-${tier.id}`}
      >
        {isBusy && purchasingTierId === tier.id
          ? t('team.settings.planPicker.openingCheckout')
          : t('team.settings.planPicker.choosePlan')}
      </button>
    );
  };

  return (
    <div style={overlayStyle} onClick={onClose} data-testid="plan-picker-modal">
      <div style={panelStyle} onClick={event => event.stopPropagation()}>
        <div style={titleRowStyle}>
          <h3 style={titleStyle}>{t('team.settings.planPicker.title')}</h3>
          <button style={closeButtonStyle} onClick={onClose} aria-label={t('common.close')}>
            ×
          </button>
        </div>

        {isLoading && <p style={noteStyle}>{t('common.loading')}</p>}
        {isError && <p style={noteStyle}>{t('team.settings.planPicker.loadError')}</p>}
        {tiers && (
          <div style={cardsRowStyle}>
            {tiers.map(tier => (
              <PlanTierCard
                key={tier.id}
                tier={tier}
                isCurrent={tier.id === currentTierId}
                action={renderAction(tier)}
              />
            ))}
          </div>
        )}
        {showMemberNote && <p style={noteStyle}>{t('team.settings.planPicker.memberNote')}</p>}
        {changesGoThroughPortal && <p style={noteStyle}>{t('team.settings.planPicker.changeInBillingNote')}</p>}
        {!showMemberNote && !inAppCheckout && <p style={noteStyle}>{t('team.settings.planPicker.contactNote')}</p>}
      </div>
    </div>
  );
};
