# Email Categorisation Pipeline

**Purpose**: The single reference for how an email thread gets its category. If you are changing anything that writes `EmailThread.categoryId`, read this first and update it after.

> Debugging a pile-up of emails in "Other"? Start with the
> [Other-category runbook](debugging-other-category-runbook.md) — it covers the
> deferral paths (org volume cap, inactivity) that bypass this pipeline entirely.

## The data model

- `EmailThread.categoryId` (UUID, nullable) is the **only** source of truth for a thread's category. It references a `UserContext` row with `contextKey = EMAIL_CATEGORY`.
- **`categoryId = NULL` means "Other"**. There is no "Other" context row and no denormalised name column (removed in #1293).
- **Pending vs Other**: a `NULL` category while `isProcessingPriority = true` means the refine pipeline below hasn't decided yet. The inbox reports these as `isCategoryPending` and buckets them under the `pending-categorisation` summary key ("AI deciding category") instead of "Other"; once the pipeline clears the flag they settle into their category (or genuinely into Other). See `isThreadCategoryPending` in `server/src/emails/email-inbox.types.ts`.
- `UserContext.contextValue` stores the category as `"Name - Description"` (sometimes emoji-prefixed). `parseCategoryName()` extracts the display name; each category also has a short stable `categoryKey` used in LLM prompts.
- `EmailThread.protoCategoryId` points at a **proto-category**: a staging bucket for suggested categories mined from "Other" emails. A thread can be "Other" (`categoryId` null) and belong to a proto at the same time.
- Supporting columns: `categorySource` (`'priority'` today; see precedence work), `categoryExplanation`, `categoryRuleTrace` (deterministic-rule trace snapshot), `localModelDebug` (shadow snapshot), `categoryDecisionTrace`.

## The intended flow: rules → local model → LLM

Both the single (`REFINE_PRIORITY`) and batch (`REFINE_PRIORITY_BATCH`) refine paths run the same three-stage sequence per email; the first stage that claims the email short-circuits the rest.

```
new email persisted (email-lifecycle.service.ts)
  ├─ enqueue FETCH_GITHUB_METADATA          (parallel; see GitHub override below)
  └─ enqueue REFINE_PRIORITY[_BATCH]        (5s debounce)
        │
        ▼
  0. skip-check   shouldSkipPriorityRecalculation
        │           (valid existing breakdown + no new mail + no force → stop)
        ▼
  1. RULES        llm-deterministic-priority.service.ts
        │           requires PRIORITY_RULE_SKIP_ENABLED (default ON)
        │           AND a matching priority rule AND a matching category rule
        │           (minus PRIORITY_RULE_SHADOW_SAMPLE_RATE, default 10%, which
        │            still runs the LLM for comparison)
        │           → writes categoryId from the rule, prioritySource='rule'
        ▼ (no match)
  2. LOCAL MODEL  local-model-promotion.service.ts
        │           requires LOCAL_MODEL_LIVE_ENABLED + per-user model, and
        │            only runs when Jev decisions are unavailable (no
        │            TYPESAFE_AI_API_KEY, or JEV_DECISIONS_ENABLED=false)
        │           priority head must be confident; category applied when it
        │            resolves, else null — priority still applied and the
        │            thread stays "Other"
        │           LOCAL_MODEL_HOLDOUT_SAMPLE_RATE % of would-be-applied
        │            threads are diverted to the LLM for accuracy measurement
        │           → writes categoryId (name→UUID resolve, family narrowing),
        │             band-midpoint priorityScore, prioritySource='local'
        ▼ (not confident / disabled)
  3. JEV → LLM    priority-analysis.service.ts → llm-priority-result.service.ts
                    urgency + goal alignment are scored by Jev first
                    (PRIORITY_SCORES decision, ≥0.8 confidence); uncertain
                    or failed answers run the prioritise-email prompt
                    categories are presented as `"Name" [id: <categoryKey>]`
                    (shortlisted first by CategoryShortlistService when the
                     list is large); a matching category RULE is injected as a
                    hint before the call and overrides the LLM's category after
                    → resolution ladder below
```

### Stage 3 resolution ladder (`llm-priority-result.service.ts → resolveCategoryAndProtoCategory`)

1. `applyCategoryKeyResolution` maps a returned `categoryKey` back to the display name.
2. `canonicaliseCategoryName` + `lookupCategoryContextId` resolve the name to a `categoryId`.
3. A matched category rule's `ruleCategoryId` wins when the name no longer resolves (rename protection).
4. Only when `categoryId` is still null: `applyDirectProtoMatch` fuzzy-matches the name against proto-categories (exact emoji-stripped name, else Levenshtein/embedding candidates confirmed by a strong LLM — see #2550/#2467 guards).
5. Every "Other" verdict first gets a second look (`reviewOtherVerdict`, prompt `suggest_proto_category`): it can file the email into an existing category that covers it, leave a one-off (test or empty mail) in Other with no suggestion, or propose a new category for recurring mail nothing covers. Only then, with a `protoCategorySuggestion`: match a full category → match/assign an existing proto (may auto-promote) → create a new proto.
6. GitHub reserved-category override supersedes the result when the thread has GitHub links.

## Out-of-band writers

These run outside the three-stage flow and also write `categoryId`:

| Writer | Trigger | Behaviour |
| --- | --- | --- |
| **GitHub override** (`github-category-override.service.ts`) | `FETCH_GITHUB_METADATA` job; also applied inline in stages 1 and 3 | Reserved categories ("PRs awaiting your review" / "Bot updates") always win when GitHub links match. |
| **Proto auto-promotion** (`proto-categories.service.ts`) | A proto reaching its threshold, synchronously during stage 3: 1 thread while the user has under 30 real categories (bootstrap), `PROMOTION_THRESHOLD` (5) up to 49, then 20 from 50 categories (`resolvePromotionThreshold`) | Re-runs dedup against real categories; folds into an existing category or creates a new one, then **bulk re-points every thread in the proto**. |
| **Category consolidation** (`category-consolidation.service.ts`) | `POST /context/consolidate-categories` | Family-scoped LLM dedup; merges loser → survivor, re-pointing threads AND category rules. |
| **User manual override** (`POST /emails/:id/category-override`) | User action | Writes `categoryId` + a `CategoryOverride` audit row. |
| **Work-item alignment** (`work-items/work-item-thread.helper.ts`) | After every single-thread category write (stages 1–3) and after a user override | Files every open thread of the same PR/issue/task under the category of the item's newest notification (a hand-set category wins until the item's next notification), as source `work_item` through the precedence guard. The inbox lists the item once, as that newest thread. See [work-item-grouping.md](work-item-grouping.md). |
| **Recategorisation** (`context-category.service.ts`) | "Generate categories from Other" | Not a direct writer — enqueues `REFINE_PRIORITY` with `forceRecalculate` for `categoryId IS NULL` threads. |

## Category rules (deterministic)

- Stored in `category_rules`: legacy hash rules (exact sender / domain / subject prefix) and **composite** rules (`fromMatchesAny` / `subjectContainsAny` / `bodyContainsAny` + NOT-contains exclusions).
- Rules link to their category by **UUID** (`categoryId`); the name is derived from the UUID at write time (#2553). Rules with a broken/null link are excluded from matching and self-healed by name on read (`healBrokenCategoryLinks`), with an admin bulk backfill as a fallback.
- Created three ways: manual CRUD (UUID picker), LLM-suggested (`POST /category-rules/suggest`, reviewed by the user before saving), and auto-generated from confident LLM categorisations (gated by thread-count + derived exclusions).
- Auto-generation never adds a sibling that duplicates an existing rule. Before any LLM spend, a candidate is reused as an exact duplicate (case, whitespace and order ignored) or skipped when a same-category rule, enabled or disabled, already does everything it would. After the gates, the rules are re-read and the candidate is folded into an overlapping same-category rule (`reconcileCompositeSpecs`). That includes a structural rule with the same sender and phrases but new sub-stream pins: the pins are unioned onto the existing rule rather than written as a new rule per run.
- Deleting an auto-generated rule (`isAutoGenerated`, from Settings or the MCP `delete_rules` tool) records a `category_rule_tombstones` row with its encrypted spec. The generator then skips, before any LLM spend and again after the sanity review, any candidate for that category whose positive conditions (senders, phrases, sub-stream pins, GitHub facts) are the same as or within the deleted rule's, whatever exclusions it adds. Rules a person wrote are never tombstoned. Tombstones follow a category when consolidation merges it and are deleted with it.
- Structural rules may have no subject/body phrases: their notification sub-stream pins (`notificationSubtype` / `notificationSubtypeAny`, e.g. `github:issue:closed:human`) and GitHub facts are the discriminating condition. Settings shows them, and the edit form sends them back unchanged.
- GitHub facts for rule matching: the single refine path refreshes the thread's `githubMetadata` inline first (`GithubCategorySignalsService.resolveForEmail`). The batch apply step (worker and Lambda), the rule-based LLM skip and the re-categorisers use the metadata the thread already caches (`buildRuleEmailMetadataFromThread`). When that fetch predates the email, they drop the state, board status and labels, and keep the author kind. Without this, a rule with a `github*` condition could never match on those paths.
- Auto-generation drafts GitHub seeds structurally before any LLM phrase call: first the GitHub facts the seed carries (alone, then narrowed to the seed's sub-stream such as `github:issue` + "QA passed", then pairs of facts), then the clean sub-stream set. See `category-rules-github-breakdown.helper.ts` and `category-rules-subtype-breakdown.helper.ts`.
- Batch triage never hides a rule: the batch path (worker and Lambda) asks a cheap triage model whether a new email in an already-scored thread needs re-analysis, and a "no" skips the whole apply step, rules included. So before triage, the runner checks the category rules (`rule-category-change.helper.ts`): an email whose rule now files it in a different category from the thread's stored one (not hand-set) skips triage and gets the full analysis, where the rule pins the category. Without this, a QA-pass comment on a bug report kept the thread's original category.
- Evaluation: composite rules first (creation order), then legacy hash probes. A category-rule match alone does **not** skip the LLM (only combined with a priority-rule match, stage 1) — it pins the category as hint + post-hoc override.

## Name → UUID resolution

The canonical resolver is `category-rules-validate.helper.ts`:
`findCategoryContextIdByName` / `buildCategoryNameToContextIdMap`, which compare the **parsed name portion** of `contextValue`, case-insensitively, tolerating a leading emoji prefix (`normaliseCategoryNameForMatch`). **Do not write a new name matcher** — every private re-implementation so far has diverged (whole-value compares that silently never match described categories).

Name matching is a *fallback*. Anything that can carry the UUID should carry the UUID.

## Measuring Jev categorisation accuracy (`[JEV-SHADOW]`)

`categorise_summary` asks Jev first and uses its answer when confidence is at least `JEV.MIN_ACCEPTED_CONFIDENCE` (0.85). Each comparison with the Gemini fallback writes one content-free `[JEV-SHADOW]` line (`server/src/llm/jev-confidence-log.ts`), ending in `outcome=`:

- `outcome=below_threshold`: Jev was not trusted and Gemini decided. Agreement per confidence band tells you whether the threshold can be lowered. Lines written before the `outcome` field existed are all of this kind.
- `outcome=accepted`: Jev's answer was used, and a sample of those answers (`JEV_ACCEPTED_AUDIT_SAMPLE_RATE`, default 10%) re-ran the same fallback in the background. `agreed=true` divided by all accepted lines estimates the accuracy of the categories BearlyMail actually applies; `family_agreed` shows whether misses stay within the right family. Gemini is a second opinion, not ground truth, so read this as an agreement rate. The audit calls are billed under `categorise_summary_jev_audit` on the token-usage dashboard.

The Logs Insights query is in the `JEV_SHADOW_LOG_TAG` comment. It filters to `outcome = "accepted"`; swap in `below_threshold` (or drop the filter and group by confidence) for threshold calibration.

## Environment flags

| Flag | Default | Effect |
| --- | --- | --- |
| `PRIORITY_RULE_SKIP_ENABLED` | on | Stage 1 rule short-circuit |
| `PRIORITY_RULE_SHADOW_SAMPLE_RATE` | 0.1 | Fraction of rule-matched emails that still run the LLM for comparison |
| `LOCAL_MODEL_SHADOW_ENABLED` | off | Log local-vs-LLM agreement without writing categories |
| `LOCAL_MODEL_LIVE_ENABLED` | off | Stage 2 local-model promotion (a confident priority applies even without a confident category). Ignored while Jev decisions are available |
| `JEV_ACCEPTED_AUDIT_SAMPLE_RATE` | 0.1 | Fraction of accepted Jev categorisations re-checked by Gemini in the background, logged as `[JEV-SHADOW] ... outcome=accepted`; `0` turns the audit off |
| `JEV_DECISIONS_ENABLED` | on (needs `TYPESAFE_AI_API_KEY`) | Jev-first priority scores and other typed decisions; `false` hands priority back to the local model / LLM |
| `WORK_ITEM_GROUPING_ENABLED` | on | Tag tool notifications with their work item and align the item's category; `false` is a kill switch |
| `LOCAL_MODEL_HOLDOUT_SAMPLE_RATE` | 0 | % of confident local decisions diverted to the LLM for applied-accuracy eval |

## Known sharp edges

- **Last-write-wins**: the out-of-band writers and stage 3 all write `categoryId` without a precedence policy; a later job can move a category an earlier (or more authoritative) writer set. In particular a **user manual override is not yet locked** against later refine runs.
- `canonicaliseCategoryName` still does longest-prefix fuzzy matching on LLM name output; constraining the LLM to return `categoryKey` only would make resolution a dictionary lookup.
- Proto promotion moves whole cohorts of threads at once; guards in #2550 and the `categoryId === null` gate keep it from overriding resolved categories, but it remains the most powerful writer.
