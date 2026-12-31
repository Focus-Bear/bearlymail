import React from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';

import { ProposalImpact } from './ProposalImpact';
import { ProposalPreviewState } from './useProposalPreview';

interface ProposalPreviewImpactProps {
  state: ProposalPreviewState;
  windowDays: number;
}

/** What the user's edited rule would have archived, re-checked as they change it. */
export const ProposalPreviewImpact: React.FC<ProposalPreviewImpactProps> = ({ state, windowDays }) => {
  const { t } = useTranslation();
  const { preview, isLoading, hasError } = state;
  return (
    <div aria-live="polite">
      {isLoading && (
        <p style={{ ...theme.typography.body.small, color: theme.colors.text.secondary, margin: 0 }}>
          {t('settings.autoArchive.editor.checking')}
        </p>
      )}
      {hasError && (
        <p style={{ ...theme.typography.body.small, color: theme.colors.error.dark, margin: 0 }}>
          {t('settings.autoArchive.editor.previewError')}
        </p>
      )}
      {preview && !isLoading && (
        <ProposalImpact stats={preview.window} windowDays={windowDays} senderTotal={preview.senderTotal} />
      )}
    </div>
  );
};
