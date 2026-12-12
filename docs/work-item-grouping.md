# Work-item grouping for tool notifications

**Purpose**: how BearlyMail ties GitHub / Jira / Linear / ClickUp notification emails to the PR, issue, ticket or task they are about, so one piece of work is one item in the inbox rather than several threads in several categories.

## The problem

Trackers send one email per event: assigned, PR opened, review requested, comment, CI run, merged. The mail provider threads them by its own rules, so:

- an issue and the PR that fixes it are separate threads (different numbers, different subjects);
- every GitHub Actions run is its own thread, so a branch that fails CI five times is five threads;
- the categoriser decides each thread from its own newest email, so the issue, the PR and its CI runs can land in different categories ("Bot updates", "PRs awaiting your review", a topic category).

## Design

```
email saved (email-lifecycle.service.ts)
  └─ tagThreadWorkItemSafely ─ extractWorkItem(from, subject, body)  ← pluggable parsers
        ├─ thread.workItemKey      = HMAC(key)  (set once; joins a known item it fixes, names or runs CI for)
        ├─ thread.workItemAliasKey = HMAC(PR title)  (so "PR run failed" emails can find the PR)
        ├─ email.workItemEvent     = opened / commented / ci_failed / merged …
        └─ a hand-set category on the item is released (the item follows this new email)
refine pipeline writes the thread's category (rules / local model / LLM) or the user overrides it
  └─ alignWorkItemCategoryAfterWrite ─ chooseWorkItemAnchor(open threads of the item) = the newest
        └─ siblings get the anchor's category, source 'work_item', via the precedence guard
inbox list + category counts (inboxWorkItemNewestThreadSql)
  └─ one row per item: only the item's newest open, visible thread is listed, in its own category
        └─ row carries workItemSummary; unread while any open thread of the item is unread
opening / reading / archiving that row acts on the whole item (work-item-siblings.helper.ts)
```

### Keys (`server/src/work-items/parsers/`)

| Source | Recognised by | Key |
| --- | --- | --- |
| GitHub PR / issue | `*@github.com` sender; `[owner/repo] … (PR #N)` / `(Issue #N)` subject, else the footer's "view it on GitHub" link | `github:owner/repo#N` (PRs and issues share a number space) |
| GitHub Actions run on a PR | `[owner/repo] PR run <status>: <workflow> - <PR title> (<sha>)` subject | `github:owner/repo:title:<title>`, which joins the PR through its title alias |
| GitHub Actions run on a push | `[owner/repo] Run <status>: <workflow> - <branch> (<sha>)` subject | `github:owner/repo:branch:<branch>` |
| Jira | `*.atlassian.net` or `jira@…` sender; `PROJ-12` in the subject, else the `/browse/PROJ-12` link when it is the only issue linked (a weekly digest links many and gets no key) | `jira:<site>:PROJ-12` |
| Linear | `@linear.app` sender; `ENG-12` in the subject, else the issue link | `linear:ENG-12` |
| ClickUp | `@clickup.com` / `@tasks.clickup.com` sender; `app.clickup.com/t/<id>` link | `clickup:<id>` |

Mail no parser recognises (people, newsletters, unknown tools) gets no key and is handled exactly as before. Adding a tool is one parser in `DEFAULT_WORK_ITEM_PARSERS`.

A PR joins an issue's item when it says `Fixes #12` (any GitHub closing keyword) or ends its title with `(#12)`, and that issue is the only one it names that the mailbox already holds — a PR that fixes several known issues stays its own item rather than joining one of them at random. Every PR notification also carries an **alias** — the PR's title — stored as `email_threads.workItemAliasKey`, because GitHub's "PR run failed" emails name the PR's title, not its number. A run email looks the alias up and joins the PR. Runs often arrive first (nobody is emailed about opening their own PR), so they group under the title until the PR's first notification arrives, which then adopts them into the PR's item.

### Events and the rolling summary

Each parser also says **what happened**, in one vocabulary for every tool (`WORK_ITEM_EVENTS`): opened, commented, mentioned, assigned, review requested, approved, changes requested, status changed, pushed, updated, CI failed/passed, merged, closed, reopened, bot activity, other. GitHub reads it from the notification facts; Jira, Linear and ClickUp from the email's opening phrase (`TRACKER_EVENT_PHRASES`, earliest phrase wins so a quoted description cannot override the opener). Anything an automation account does besides opening, closing, merging or a CI result is `bot_activity`.

The event is stored per email (`emails.workItemEvent`, an enum value, not content). The inbox API attaches `workItemSummary` to each keyed thread: every notification of the item, across all its threads, oldest first, folded by `buildWorkItemSummary` — repeats collapse ("CI failed ×2"), and **low-signal events** (pushed, updated, CI passed, bot activity, other) are only counted. The card shows "Opened → CI failed ×2 → Mentioned you → Approved → Merged · +2 quiet updates".

Only an HMAC of the key is stored (`computeFingerprintHmac`): repo and project names are as private as the encrypted subject, and grouping needs only equality. Headers are not stored, so parsers read the subject and body that are.

### One row per item, in its newest category

The inbox lists each work item **once**. `inboxWorkItemNewestThreadSql` (in the shared inbox scope, so the list and the category counts agree) hides a work-item thread while another open, visible thread of the same item has a newer email. The item therefore shows as its newest thread, in that thread's category, whichever category or accordion is loaded. A newer sibling that is still batched or snoozed does not hide the item.

Two more kinds of newer thread leave an older one listed, so an item never goes missing from the list being looked at:

- **An unstarred thread never hides a starred one.** An item in Action stays there when a newer notification arrives, and that notification gets its own Triage row. The other way round, starring a row keeps the item's older unstarred threads out of Triage.
- **A thread the current filters leave out hides nothing in its own tab.** With Triage filtered to High and above, the item shows as its newest High thread even if a low-priority update came later.

Keyboard navigation, selection and paging need no changes: the list is still flat, it just holds items.

The row stands for the whole item:

- **Open** (`GET /emails/:id/thread`) returns every email of every thread of the item, newest first, and `GET /emails/:id` returns `workItemSummary` for the header line.
- **Mark read** (`PUT /emails/:id/read`, bulk read) also marks the unread emails in the item's other open threads read and syncs them to the provider.
- **Archive** (single and bulk) archives the threads the row stands for. When an item has a row in both tabs, archiving one leaves the other: a Triage row never takes starred threads with it, and an Action row leaves newer unstarred ones.
- The row is unread while any open thread of the item has an unread email.
- **GitHub mentions** (`githubMentionedAt`, see `github-mention-priority.helper.ts`) follow the item. The row shows the mention badge while any open thread of the item is mentioned, and a new notification on a mentioned item carries the mention onto its thread (`carryOpenGithubMention`), so that thread's priority run keeps the Urgent floor. A later CI run or bot comment on the same PR therefore cannot bury the mention. Archiving the row clears the mention on every thread it archives.

**Category: the item follows its newest email.** Rules, the local model and the LLM still decide each email's category. `chooseWorkItemAnchor` picks the thread with the newest email, and alignment files the other open threads under its category (through the precedence guard, so a rule-placed sibling keeps its own until its next email; the list never shows it anyway). A category the user picks by hand wins until the item's next notification arrives: tagging that notification demotes `user` to `work_item` on the item's threads, so the new email's decision applies. An item is never dragged into "Other" or into a still-pending decision.

### Kill switch

`WORK_ITEM_GROUPING_ENABLED=false` stops tagging, alignment, the one-row-per-item list, the summaries and the item-wide read/archive/open, so every thread is listed and handled on its own again. Default on for all users.

## Not built yet

- **Auto-archiving quiet events.** Low-signal events are folded in the summary, but their emails still arrive. Archiving them would write to the user's mailbox, so it should be an opt-in auto-archive rule, never a default.
- **"Since you last looked".** The summary is the item's whole history; marking which steps are new needs the read state per email in the summary query.
- **Push runs → PR.** Push-triggered runs name a branch, not a PR title; joining them needs the PR's head branch.
- **Workflows and auto-archive** act on one thread (`archiveThreadById`), not the whole item.
- **Header capture.** `X-GitHub-Reason`, `List-ID` and `In-Reply-To` would make keys exact; the provider parsers see headers but do not store them.
- **Backfill.** Existing threads join an item (and get an alias) when their next notification arrives; emails tagged before events existed count as quiet "other" updates.
