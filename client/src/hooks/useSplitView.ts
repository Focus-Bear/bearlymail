import { useCallback, useEffect, useRef, useState } from 'react';
import { clampSplitPosition, loadSplitPosition, saveSplitPosition } from 'utils/splitPosition';

import { TIMEOUT_300_MS } from 'constants/numbers';
import { useResponsiveBreakpoints } from 'hooks/useResponsiveBreakpoints';

interface UseSplitViewReturn {
  selectedEmailId: string | null;
  panelExpanded: boolean;
  splitPosition: number;
  isResizing: boolean;
  isMobile: boolean;
  setSelectedEmailId: React.Dispatch<React.SetStateAction<string | null>>;
  setPanelExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  openEmail: (emailId: string) => void;
  closeEmail: () => void;
  togglePanel: () => void;
  expandPanel: () => void;
  collapsePanel: () => void;
  setSplitPosition: (position: number) => void;
  startResize: () => void;
  endResize: () => void;
}

export function useSplitView(): UseSplitViewReturn {
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [panelExpanded, setPanelExpanded] = useState(false);
  const [splitPosition, setSplitPositionState] = useState<number>(loadSplitPosition);
  const [isResizing, setIsResizing] = useState(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const breakpoints = useResponsiveBreakpoints();

  // Save position to localStorage with debounce
  const savePosition = useCallback((position: number) => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveTimeoutRef.current = setTimeout(() => {
      saveSplitPosition(position);
    }, TIMEOUT_300_MS); // Debounce by 300ms
  }, []);

  const setSplitPosition = useCallback(
    (position: number) => {
      const clampedPosition = clampSplitPosition(position);
      setSplitPositionState(clampedPosition);
      savePosition(clampedPosition);
    },
    [savePosition]
  );

  const startResize = useCallback(() => {
    setIsResizing(true);
  }, []);

  const endResize = useCallback(() => {
    setIsResizing(false);
  }, []);

  const openEmail = useCallback((emailId: string) => {
    setSelectedEmailId(emailId);
    setPanelExpanded(false);
  }, []);

  const closeEmail = useCallback(() => {
    setSelectedEmailId(null);
    setPanelExpanded(false);
  }, []);

  const togglePanel = useCallback(() => {
    setPanelExpanded(prev => !prev);
  }, []);

  const expandPanel = useCallback(() => {
    setPanelExpanded(true);
  }, []);

  const collapsePanel = useCallback(() => {
    setPanelExpanded(false);
  }, []);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  return {
    selectedEmailId,
    panelExpanded,
    splitPosition,
    isResizing,
    isMobile: breakpoints.isMobile,
    setSelectedEmailId,
    setPanelExpanded,
    openEmail,
    closeEmail,
    togglePanel,
    expandPanel,
    collapsePanel,
    setSplitPosition,
    startResize,
    endResize,
  };
}
