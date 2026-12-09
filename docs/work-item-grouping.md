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
        ├─ thread.workItemKey      = HMAC(key)  (set once; a PR that "Fixes #12" joins #12's item if known)
        └─ thread.workItemNeedsYouAt = receivedAt when the email is addressed to the user
refine pipeline writes the thread's category (rules / local model / LLM) or the user overrides it
  └─ alignWorkItemCategoryAfterWrite ─ chooseWorkItemAnchor(open threads of the item)
        └─ siblings get the anchor's category, source 'work_item', via the precedence guard
inbox API returns workItemKey per thread
  └─ client: "N updates on this item · Archive all N" on each card of a multi-update item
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

A PR joins an issue's item when it says `Fixes #12` (any GitHub closing keyword) or ends its title with `(#12)`. Every PR notification also carries an **alias** — the PR's title — stored as `email_threads.workItemAliasKey`, because GitHub's "PR run failed" emails name the PR's title, not its number. A run email looks the alias up and joins the PR.

### Events and the rolling summary

Each parser also says **what happened**, in one vocabulary for every tool (`WORK_ITEM_EVENTS`): opened, commented, mentioned, assigned, review requested, approved, changes requested, status changed, pushed, updated, CI failed/passed, merged, closed, reopened, bot activity, other. GitHub reads it from the notification facts; Jira, Linear and ClickUp from the email's opening phrase (`TRACKER_EVENT_PHRASES`, earliest phrase wins so a quoted description cannot override the opener). Anything an automation account does besides opening, closing, merging or a CI result is `bot_activity`.

The event is stored per email (`emails.workItemEvent`, an enum value, not content). The inbox API attaches `workItemSummary` to each keyed thread: every notification of the item, across all its threads, oldest first, folded by `buildWorkItemSummary` — repeats collapse ("CI failed ×2"), and **low-signal events** (pushed, updated, CI passed, bot activity, other) are only counted. The card shows "Opened → CI failed ×2 → Mentioned you → Approved → Merged · +2 quiet updates".

Only an HMAC of the key is stored (`computeFingerprintHmac`): repo and project names are as private as the encrypted subject, and grouping needs only equality. Headers are not stored, so parsers read the subject and body that are.

### One category per item

`chooseWorkItemAnchor` picks the thread whose category the whole item takes, among open threads that have a real category:

1. a category the user chose by hand for any notification of the item;
2. else the newest notification addressed to the user (review requested, assigned, mentioned) — a later bot comment or CI run cannot carry the item away from where the request was filed;
3. else the newest update.

Siblings are written as `categorySource = 'work_item'` (rank 20, same as the automated picks) through `updateThreadCategoryWithPrecedence`, so user- and rule-placed threads never move. An item is never dragged into "Other" or into a still-pending decision.

### Sticky item category (default on)

Most GitHub category rules key on the *event* (`github:pr:merged:human`, `github:pr:comment:bot`, …), so each new email used to refile its thread: a PR went "PR updates" → "Bot PR updates" → "QA passed" → "Merged". With `WORK_ITEM_STICKY_CATEGORY_ENABLED` on (the default):

- a per-email automated category decision (rule, local model, LLM) does not move a work-item thread that already has a category (`WORK_ITEM_KEEPS_CATEGORY_SQL` in the precedence guard); the user always can, and bulk writes not decided from one email (a retroactive rule, a proto promotion) are unaffected;
- the anchor falls back to the item's **first** notification instead of its newest (user choice and "needs you" still come first);
- `work_item` ranks 45 (above `rule`, below `user`), so alignment can file a PR that joins an issue with the issue even when a rule placed the PR.

`WORK_ITEM_STICKY_CATEGORY_ENABLED=false` restores per-email refiling.

### Kill switch

`WORK_ITEM_GROUPING_ENABLED=false` stops both tagging and alignment. Default on for all users.

## Not built yet

- **Collapsing an item to one card.** Keyboard navigation indexes the flat `emails` list in several hooks (`useInboxKeyboardNavigation`, `useKeyboardShortcuts`, `useInboxEmailHandlers`), independently of the per-category lists. Folding cards needs those to share one display-order list first. Until then each thread of an item shows the same summary line and the "N updates · Archive all N" badge.
- **Auto-archiving quiet events.** Low-signal events are folded in the summary, but their emails still arrive as unread threads. Archiving them would write to the user's mailbox, so it should be an opt-in auto-archive rule, never a default.
- **"Since you last looked".** The summary is the item's whole history; marking which steps are new needs the read state per email in the summary query.
- **Push runs → PR.** Push-triggered runs name a branch, not a PR title; joining them needs the PR's head branch.
- **Header capture.** `X-GitHub-Reason`, `List-ID` and `In-Reply-To` would make keys exact; the provider parsers see headers but do not store them.
- **Backfill.** Existing threads join an item (and get an alias) when their next notification arrives; emails tagged before events existed count as quiet "other" updates.
