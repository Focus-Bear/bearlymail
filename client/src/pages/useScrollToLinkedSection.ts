import { useEffect } from 'react';

/**
 * Scrolls to the section named in the URL, such as `/#pricing`, once the landing
 * page is on screen. A browser does this itself for plain HTML, but here it looks
 * for the section before React has rendered it, gives up and stays at the top.
 * Links from the blog, which is plain HTML outside the app, depend on this.
 */
export function useScrollToLinkedSection(): void {
  useEffect(() => {
    const sectionId = window.location.hash.slice(1);
    if (!sectionId) {
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView();
  }, []);
}
