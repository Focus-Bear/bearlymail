import React from 'react';
import { Trans } from 'react-i18next';
import { theme } from 'theme/theme';

export const NEXT_STEP_TEST_IDS = {
  ACTION_LINK: 'next-step-action-link',
  FOLLOW_UP_LINK: 'next-step-follow-up-link',
} as const;

const NEXT_STEP_KEYS = {
  BOTH: 'inbox.nextStep.both',
  ACTION_ONLY: 'inbox.nextStep.actionOnly',
  FOLLOW_UP_ONLY: 'inbox.nextStep.followUpOnly',
} as const;

interface NextStepWorkLinksProps {
  /** Conversations waiting in Action. */
  actionCount: number;
  /** Conversations waiting in Follow Up. */
  followUpCount: number;
  onOpenAction: () => void;
  /** Without it the Follow Up tab name is shown in bold rather than as a link. */
  onOpenFollowUp?: () => void;
  style?: React.CSSProperties;
}

interface TabLinkProps {
  onClick: () => void;
  testId: string;
  children?: React.ReactNode;
}

/** A tab name inside a sentence that switches to that tab. Trans fills in the children. */
const TabLink: React.FC<TabLinkProps> = ({ onClick, testId, children }) => (
  <button
    type="button"
    onClick={onClick}
    data-testid={testId}
    style={{
      background: 'none',
      border: 'none',
      padding: 0,
      font: 'inherit',
      color: theme.colors.accent.success,
      fontWeight: theme.typography.fontWeight.semibold,
      textDecoration: 'underline',
      cursor: 'pointer',
    }}
  >
    {children}
  </button>
);

function pickNextStepKey(actionCount: number, followUpCount: number): string | null {
  if (actionCount > 0 && followUpCount > 0) {
    return NEXT_STEP_KEYS.BOTH;
  }
  if (actionCount > 0) {
    return NEXT_STEP_KEYS.ACTION_ONLY;
  }
  return followUpCount > 0 ? NEXT_STEP_KEYS.FOLLOW_UP_ONLY : null;
}

/**
 * Says plainly what to do next once the important new mail is triaged, with the
 * Action / Follow Up tab names as links to those tabs. New users don't know what
 * those tab names mean, so each one is explained in the same sentence.
 */
export const NextStepWorkLinks: React.FC<NextStepWorkLinksProps> = ({
  actionCount,
  followUpCount,
  onOpenAction,
  onOpenFollowUp,
  style,
}) => {
  const i18nKey = pickNextStepKey(actionCount, followUpCount);
  if (!i18nKey) {
    return null;
  }
  return (
    <p style={style} data-testid="next-step-work">
      <Trans
        i18nKey={i18nKey}
        values={{ actionCount, followUpCount }}
        components={{
          actionLink: <TabLink onClick={onOpenAction} testId={NEXT_STEP_TEST_IDS.ACTION_LINK} />,
          followUpLink: onOpenFollowUp ? (
            <TabLink onClick={onOpenFollowUp} testId={NEXT_STEP_TEST_IDS.FOLLOW_UP_LINK} />
          ) : (
            <strong />
          ),
        }}
      />
    </p>
  );
};
