import { useEffect, useRef, useState } from 'react';

import { previewAutoArchiveProposal, ProposalEdits, ProposalPreview } from './autoArchiveProposals.api';

export interface ProposalPreviewState {
  preview: ProposalPreview | null;
  isLoading: boolean;
  hasError: boolean;
}

/**
 * Re-simulates a proposal with the user's edits (keywords, sender name)
 * whenever they change, so the user sees what the edited rule would have
 * archived before approving it. `null` edits = the proposal as mined, which
 * needs no request. Only the latest request's answer is kept.
 */
export function useProposalPreview(proposalId: string, edits: ProposalEdits | null): ProposalPreviewState {
  const [state, setState] = useState<ProposalPreviewState>({ preview: null, isLoading: false, hasError: false });
  const latestRequest = useRef(0);
  const subjectKey = edits?.keywords.subjectPatterns.join('\n');
  const bodyKey = edits?.keywords.bodyPatterns.join('\n');
  const senderNameKey = edits?.senderName;

  useEffect(() => {
    if (!edits) {
      return;
    }
    latestRequest.current += 1;
    const requestId = latestRequest.current;
    setState(current => ({ ...current, isLoading: true, hasError: false }));
    previewAutoArchiveProposal(proposalId, edits)
      .then(preview => {
        if (requestId === latestRequest.current) {
          setState({ preview, isLoading: false, hasError: false });
        }
      })
      .catch(() => {
        if (requestId === latestRequest.current) {
          setState({ preview: null, isLoading: false, hasError: true });
        }
      });
    // Keyed on the joined lists so a re-render with equal arrays does not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proposalId, subjectKey, bodyKey, senderNameKey]);

  return state;
}
