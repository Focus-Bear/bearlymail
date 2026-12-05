import { useInfiniteQuery } from '@tanstack/react-query';
import axios from 'axios';
import { SentEmail, SentEmailsPage } from 'types/email';

import { API_URL } from 'config/api';
import { API_ENDPOINT_SENT_EMAILS } from 'constants/strings';

import { STALE_TIME_1_MIN } from './constants';
import { emailKeys } from './queryKeys';

/** Matches the server's default page size for GET /emails/sent. */
export const SENT_EMAILS_PAGE_SIZE = 50;

async function fetchSentEmailsPage(offset: number): Promise<SentEmailsPage> {
  const response = await axios.get<SentEmailsPage>(`${API_URL}${API_ENDPOINT_SENT_EMAILS}`, {
    params: { limit: SENT_EMAILS_PAGE_SIZE, offset },
  });
  return response.data;
}

/** The offset of the next page, or undefined once the server says there is none. */
function getNextOffset(lastPage: SentEmailsPage, allPages: SentEmailsPage[]): number | undefined {
  return lastPage.hasMore ? allPages.length * SENT_EMAILS_PAGE_SIZE : undefined;
}

/** The user's sent emails, newest first, a page at a time ("Load more"). */
export function useSentEmailsQuery() {
  const query = useInfiniteQuery({
    queryKey: emailKeys.sent,
    queryFn: ({ pageParam }) => fetchSentEmailsPage(pageParam),
    initialPageParam: 0,
    getNextPageParam: getNextOffset,
    staleTime: STALE_TIME_1_MIN,
  });
  const sentEmails: SentEmail[] = query.data?.pages.flatMap(page => page.emails) ?? [];
  return { ...query, sentEmails };
}
