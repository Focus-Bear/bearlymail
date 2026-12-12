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
| GitHub Actions run | `[owner/repo] Run <status>: <workflow> - <branch> (<sha>)` subject | `github:owner/repo:branch:<branch>` |
| Jira | `*.atlassian.net` or `jira@…` sender; `PROJ-12` in the subject, else the `/browse/PROJ-12` link | `jira:<site>:PROJ-12` |
| Linear | `@linear.app` sender; `ENG-12` in the subject, else the issue link | `linear:ENG-12` |
| ClickUp | `@clickup.com` / `@tasks.clickup.com` sender; `app.clickup.com/t/<id>` link | `clickup:<id>` |

Mail no parser recognises (people, newsletters, unknown tools) gets no key and is handled exactly as before. Adding a tool is one parser in `DEFAULT_WORK_ITEM_PARSERS`.

Only an HMAC of the key is stored (`computeFingerprintHmac`): repo and project names are as private as the encrypted subject, and grouping needs only equality. Headers are not stored, so parsers read the subject and body that are.

### One category per item

`chooseWorkItemAnchor` picks the thread whose category the whole item takes, among open threads that have a real category:

1. a category the user chose by hand for any notification of the item;
2. else the newest notification addressed to the user (review requested, assigned, mentioned) — a later bot comment or CI run cannot carry the item away from where the request was filed;
3. else the newest update.

Siblings are written as `categorySource = 'work_item'` (rank 20, same as the automated picks) through `updateThreadCategoryWithPrecedence`, so user- and rule-placed threads never move. An item is never dragged into "Other" or into a still-pending decision.

### Kill switch

`WORK_ITEM_GROUPING_ENABLED=false` stops both tagging and alignment. Default on for all users.

## Not built yet

- **Collapsing an item to one card.** Keyboard navigation indexes the flat `emails` list in several hooks (`useInboxKeyboardNavigation`, `useKeyboardShortcuts`, `useInboxEmailHandlers`), independently of the per-category lists. Folding cards needs those to share one display-order list first.
- **Rolled-up summary** ("PR #123 — opened by A, 3 comments, CI failed, review requested from you") and an "events since you last looked" list, built from the per-email GitHub facts (`github-notification-facts.util.ts`) and their Jira/Linear/ClickUp equivalents.
- **Auto-archiving purely informational events** per item (bot comments, CI passes) while never hiding review requests, mentions or assignments.
- **CI runs → PR.** Run emails name a branch, not a PR; joining them to the PR needs the PR's head branch (available from the GitHub API metadata already fetched for linked threads).
- **Header capture.** `X-GitHub-Reason`, `List-ID` and `In-Reply-To` would make keys exact; the provider parsers see headers but do not store them.
- **Backfill.** Existing threads join an item when their next notification arrives.
