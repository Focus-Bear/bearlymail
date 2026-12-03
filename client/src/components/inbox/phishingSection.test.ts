/**
 * Report 2026-12-01 (BearlyMail): "📨 Follow-up & Chasing Replies" rendered in Action
 * with a 0 badge and no rows, while the summary and the server trace both kept its one
 * thread. The thread was loaded fine; the client filed it under "Dangerous / Phishing"
 * (a high verdict overrides the server category), a section the summary never lists.
 * So the thread was shown nowhere and its category was an empty header.
 */
import { Email } from 'types/email';

import { getEmailGroupKey } from 'components/inbox/CategoryAccordion';
import {
  buildDisplayCategories,
  buildEmailCategoryMap,
  countPhishingRowsBySummaryBucket,
  describeCategoryRowPlacement,
  isClientDerivedCategory,
} from 'components/inbox/inboxCategoryHelpers';
import {
  CATEGORY_DANGEROUS_PHISHING,
  CATEGORY_KEY_PENDING,
  CATEGORY_OTHER,
  CATEGORY_PENDING,
  MODE_ACTION,
  PHISHING_CONFIDENCE_HIGH,
  PHISHING_CONFIDENCE_MEDIUM,
} from 'constants/strings';
import { getCategoryKey } from 'hooks/useEmailFetching';
import { CategorySummaryItem } from 'store/slices/emailSlice';
import { CATEGORY_KEY_UNCATEGORIZED } from 'store/slices/inboxDataSlice';

const FOLLOW_UP_ID = '9464852d-6d19-45b6-bdb5-ab9b3209c0eb';
const FOLLOW_UP_NAME = '📨 Follow-up & Chasing Replies';
const INTERNSHIP_ID = 'internship-uuid';
const INTERNSHIP_NAME = '🎓 Internship admin';

function makeEmail(overrides: Partial<Email>): Email {
  return {
    id: 'email',
    threadId: 'thread',
    from: 'sender@example.com',
    subject: 'Subject',
    isRead: false,
    isSnoozed: false,
    isArchived: false,
    receivedAt: '2026-12-01T00:00:00Z',
    category: FOLLOW_UP_NAME,
    category_id: FOLLOW_UP_ID,
    phishingConfidence: null,
    ...overrides,
  } as Email;
}

const phishingFollowUp = makeEmail({
  id: 'chaser',
  threadId: '1a16217660705826',
  phishingConfidence: PHISHING_CONFIDENCE_HIGH,
});
const internshipEmail = makeEmail({ id: 'timesheet', category: INTERNSHIP_NAME, category_id: INTERNSHIP_ID });

const reportedSummary: CategorySummaryItem[] = [
  { id: FOLLOW_UP_ID, name: FOLLOW_UP_NAME, count: 1 },
  { id: INTERNSHIP_ID, name: INTERNSHIP_NAME, count: 1 },
];

/** Every rendered section's badge must match the rows rendered under it. */
function expectCountsMatchRows(sections: Array<{ id: string | null; name: string; count: number }>, emails: Email[]) {
  const rowsByKey = buildEmailCategoryMap(emails, MODE_ACTION, null);
  sections.forEach(section => {
    const rows = rowsByKey.get(getCategoryKey(section.id, section.name))?.emails ?? [];
    expect({ section: section.name, rows: rows.length }).toEqual({ section: section.name, rows: section.count });
  });
}

describe('loaded phishing rows get a section of their own', () => {
  it('drops the category whose only row went to Dangerous / Phishing, and shows that row', () => {
    const emails = [phishingFollowUp, internshipEmail];

    const sections = buildDisplayCategories(reportedSummary, emails, [], MODE_ACTION);

    expect(sections).toEqual([
      { id: CATEGORY_DANGEROUS_PHISHING, name: CATEGORY_DANGEROUS_PHISHING, count: 1 },
      { id: INTERNSHIP_ID, name: INTERNSHIP_NAME, count: 1 },
    ]);
    expectCountsMatchRows(sections, emails);
  });

  it('also drops it in the admin debug view: an emptiness explained by the move is not a bug', () => {
    const sections = buildDisplayCategories(
      reportedSummary,
      [phishingFollowUp, internshipEmail],
      [],
      MODE_ACTION,
      true
    );

    expect(sections.map(section => section.id)).toEqual([CATEGORY_DANGEROUS_PHISHING, INTERNSHIP_ID]);
  });

  it('keeps a category with other rows, minus the row that moved', () => {
    const summary = [{ id: FOLLOW_UP_ID, name: FOLLOW_UP_NAME, count: 3 }];
    const emails = [
      phishingFollowUp,
      makeEmail({ id: 'real-chaser-1', threadId: 't1' }),
      makeEmail({ id: 'real-chaser-2', threadId: 't2' }),
    ];

    const sections = buildDisplayCategories(summary, emails, [], MODE_ACTION);

    expect(sections).toEqual([
      { id: CATEGORY_DANGEROUS_PHISHING, name: CATEGORY_DANGEROUS_PHISHING, count: 1 },
      { id: FOLLOW_UP_ID, name: FOLLOW_UP_NAME, count: 2 },
    ]);
    expectCountsMatchRows(sections, emails);
  });

  it('moves medium-confidence rows out of Other, where the summary counts them', () => {
    const summary = [{ id: null, name: CATEGORY_OTHER, count: 1 }];
    const suspicious = makeEmail({
      id: 'other-phish',
      category: CATEGORY_OTHER,
      category_id: null,
      phishingConfidence: PHISHING_CONFIDENCE_MEDIUM,
    });

    const sections = buildDisplayCategories(summary, [suspicious], [], MODE_ACTION);

    expect(sections).toEqual([{ id: CATEGORY_DANGEROUS_PHISHING, name: CATEGORY_DANGEROUS_PHISHING, count: 1 }]);
  });

  it('pins the phishing section after the pending bucket and ahead of the stable order', () => {
    const summary = [
      { id: INTERNSHIP_ID, name: INTERNSHIP_NAME, count: 1 },
      { id: FOLLOW_UP_ID, name: FOLLOW_UP_NAME, count: 2 },
      { id: CATEGORY_KEY_PENDING, name: CATEGORY_PENDING, count: 1 },
    ];
    const emails = [phishingFollowUp, internshipEmail];

    const sections = buildDisplayCategories(summary, emails, [INTERNSHIP_ID, FOLLOW_UP_ID], MODE_ACTION);

    expect(sections.map(section => section.id)).toEqual([
      CATEGORY_KEY_PENDING,
      CATEGORY_DANGEROUS_PHISHING,
      INTERNSHIP_ID,
      FOLLOW_UP_ID,
    ]);
  });

  it('adds nothing when no loaded row is phishing', () => {
    const sections = buildDisplayCategories(reportedSummary, [internshipEmail], [], MODE_ACTION);

    expect(sections).toEqual(reportedSummary);
  });

  it('counts a pending phishing row against the pending bucket, which is where the summary has it', () => {
    const pendingPhish = makeEmail({
      id: 'pending-phish',
      category: CATEGORY_OTHER,
      category_id: null,
      isCategoryPending: true,
      phishingConfidence: PHISHING_CONFIDENCE_HIGH,
    });

    expect(countPhishingRowsBySummaryBucket([pendingPhish, phishingFollowUp])).toEqual(
      new Map([
        [CATEGORY_KEY_PENDING, 1],
        [FOLLOW_UP_ID, 1],
      ])
    );
  });

  it('keys the phishing section the same way its rows are grouped, and marks it client-derived', () => {
    const [phishingSection] = buildDisplayCategories(reportedSummary, [phishingFollowUp], [], MODE_ACTION);

    expect(getCategoryKey(phishingSection.id, phishingSection.name)).toBe(getEmailGroupKey(phishingFollowUp));
    expect(isClientDerivedCategory(phishingSection)).toBe(true);
    expect(isClientDerivedCategory({ id: FOLLOW_UP_ID })).toBe(false);
    expect(isClientDerivedCategory({ id: null })).toBe(false);
  });
});

describe('describeCategoryRowPlacement (admin empty-category panel)', () => {
  it('shows the stored row went to another section', () => {
    expect(describeCategoryRowPlacement([phishingFollowUp, internshipEmail], FOLLOW_UP_ID)).toEqual({
      stored: 1,
      archivedLocally: 0,
      renderedElsewhere: 1,
    });
  });

  it('shows a row hidden by a locally archived copy', () => {
    const archived = makeEmail({ id: 'archived', isArchived: true });

    expect(describeCategoryRowPlacement([archived], FOLLOW_UP_ID)).toEqual({
      stored: 1,
      archivedLocally: 1,
      renderedElsewhere: 0,
    });
  });

  it('keys Other rows as uncategorized', () => {
    const other = makeEmail({ id: 'other', category: CATEGORY_OTHER, category_id: null });

    expect(describeCategoryRowPlacement([other], CATEGORY_KEY_UNCATEGORIZED).stored).toBe(1);
  });
});
