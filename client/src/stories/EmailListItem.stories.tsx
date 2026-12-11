/**
 * EmailListItem stories — uses EmailListItemView (presentational).
 * No Redux store needed — animation state is passed directly as props (issue #1219).
 */
import type { Meta, StoryObj } from '@storybook/react';

import { DRAFTED_FOLLOWUP_DATA, EMPTY_FOLLOWUP_DATA, ItemDemo } from './storyHelpers/EmailListItemDemo';

const meta: Meta<typeof ItemDemo> = {
  title: 'Inbox/EmailListItem',
  component: ItemDemo,
  parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof ItemDemo>;

export const Default: Story = { name: 'Default', args: {} };

// Draft delivery mode: the auto-responder saved a reply the user hasn't sent yet.
export const AutoResponseDraftReady: Story = {
  name: 'Auto-responder draft ready',
  args: { emailOverrides: { hasAutoResponseDraft: true } },
};
export const AutoResponseDraftReadyNarrow: Story = {
  name: 'Auto-responder draft ready (phone)',
  args: { emailOverrides: { hasAutoResponseDraft: true }, maxWidth: 360 },
};
// A teammate's GitHub comment mentioned the user's GitHub account: held at
// Urgent and flagged with the dark "Mentioned on GitHub" badge.
const GITHUB_MENTION_OVERRIDES = {
  from: 'notifications@github.com',
  fromName: 'Terry Teammate',
  subject: 'Re: [acme/widgets] feat: add sprockets (PR #12)',
  summary: '@octouser can you check the migration before I merge?',
  priorityScore: 95,
  receivedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  githubMentionedAt: '2026-12-11T08:24:07.000Z',
};
export const GithubMention: Story = {
  name: 'Mentioned on GitHub',
  args: { emailOverrides: GITHUB_MENTION_OVERRIDES },
};
export const GithubMentionNarrow: Story = {
  name: 'Mentioned on GitHub (phone)',
  args: { emailOverrides: GITHUB_MENTION_OVERRIDES, maxWidth: 360 },
};
export const Selected: Story = { name: 'Selected', args: { isSelected: true } };
export const AnimatingArchive: Story = {
  name: 'Animating — archive',
  args: { animating: 'archive' },
};
export const AnimatingPriority: Story = {
  name: 'Animating — priority',
  args: { animating: 'priority' },
};

// Follow-up mode, narrow (split-view) width — reproduces the reported issues:
// the empty draft box, and the snooze/archive actions wrapping to a new line.
export const FollowUpNoDraft: Story = {
  name: 'Follow-up — no draft (narrow)',
  args: { mode: 'follow-up', followUpData: EMPTY_FOLLOWUP_DATA, maxWidth: 520 },
};
export const FollowUpWithDraft: Story = {
  name: 'Follow-up — with draft (narrow)',
  args: { mode: 'follow-up', followUpData: DRAFTED_FOLLOWUP_DATA, maxWidth: 520 },
};

export const NarrowActionColumn: Story = {
  name: 'Action — narrow split-view column',
  args: { mode: 'action', isSelected: true, maxWidth: 280 },
};
