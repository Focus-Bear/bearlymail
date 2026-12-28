# Jev prompt audit

Audited the current prompt files and their output contracts on 2026-09-30. Category selection and the eleven decisions in "Production routing" below now use Jev first; the remaining entries describe the intended decomposition, not completed migrations. Fixture-level Jev vs Gemini results are in the evaluation section.

Jev returns typed judgments, not generated prose. Existing category selection now uses Jev first, with Gemini fallback on uncertainty or failure. Other remains a valid choice; suggesting a new category is a separate Gemini operation. The same principle applies to the remaining prompts: keep exact lookups, dates, arithmetic and execution in code; use Jev for judgments; keep Gemini for generated text and uncertain judgments.

## Production routing (2026-10-04)

Call sites attach a typed `jevDecision` to their existing `LLMRequest`. `LLMCoreService.generateText` asks Jev first (`server/src/llm/jev-decisions/`). If every answer that shapes the output clears the decision's threshold and no generated text is needed, it returns JSON in the contract the call site already parses. Otherwise the original provider call runs unchanged. The policy and input are sent once in Jev `state`. Usage is logged under the caller's operation with provider `typesafe`. `JEV_DECISIONS_ENABLED=false` disables it, and nothing changes unless `TYPESAFE_AI_API_KEY` is set.

| Decision | Call site | Jev answers alone when | Still goes to the existing model |
| --- | --- | --- | --- |
| Workflow NL condition | `WorkflowExecutionService.evaluateNaturalLanguageCondition` | confident match / no match | uncertain |
| Distraction phrase | `TriageService.verifyDistractionPhrase` | confident verdict | uncertain |
| MCP sender tool | `McpSenderMappingService.askLLM` | confident tool + string argument (still validated against the schema) | uncertain |
| Contact type | `ContactTypeClassifierService.classifyContactType` | confident type | uncertain |
| Email type | `EmailClassifierService.classifyWithLLM` | all flags, personalisation and urgency confident | any uncertain answer |
| Custom exclusion rules | `EmailClassifierService.checkCustomExclusionRules` | confident exact rule or none | uncertain |
| Category duplicate | `ProtoCategoriesService.matchAgainstFullList` (thinking pass only) | confident exact candidate or none; reasoning says it was Jev | uncertain |
| Merge duplicate categories | `identifyDuplicateCategories` | every pair confidently not a duplicate | any duplicate pair (the model picks groups and the canonical name), or >14 categories |
| Incremental priority | `IncrementalAnalysisService.checkIfRecalcNeeded` | confident recalc verdict, plus a confident urgency change when the recalc is skipped; uncertain → recalculate (see "Incremental priority threshold" below) | only when Jev is unavailable |
| Phishing | `LlmSummarizationService.checkPhishingOnly` (primary check only) | confidently legitimate (threshold 0.9) | phishing or unsure → Nova → Gemini confirmation writes the banner reason |
| Priority scores | `PriorityAnalysisService.analyzePriority` (`prioritise-email.md`) | confident newsletter verdict, urgency and (when the user has goals) goal alignment; explanations say they are Jev verdicts | any uncertain answer → the prioritise-email prompt. Jev also replaces the local model here (see `local-models/README.md`) |

Thresholds are 0.8 on Jev's documented confidence scale, except phishing clearance at 0.9 and the incremental priority check at 0.6 (see "Incremental priority threshold" below). Not routed:

- opt-out detection: no production caller
- batch triage: one fixture
- mixed prompts that need generated text

Fixture replay of the ten routed suites with the production definitions (60 cases): Gemini alone 58/60 (median 1.2 s). Cascade at 0.8: 60/60, with 47 cases answered by Jev alone and a median of 0.31 s. Tokens roughly double, so the measured gain is accuracy and latency; cost depends on TypeSafe pricing. The harness now evaluates these suites through the production definitions, so fixture results track what ships. CI's promptfoo job runs `JEV_EVAL_GATE=accepted node promptfoo/run-jev-evaluation.cjs` over these suites. It fails if any answer production would accept from Jev is wrong, and warns when the `TYPESAFE_AI_API_KEY` secret is missing. Locally on 2026-10-04: 47 accepted, all correct; 13 deferred.

## Bounded decisions

| Prompt | Jev implementation shape | Contract and validation requirements |
| --- | --- | --- |
| `categorise-summary.md` | Implemented: Choice over exact existing categories plus Other | Shared production/evaluation helper. Accept Choice confidence ≥0.85 (lowered from 0.9 after production shadow logs showed 91% Gemini agreement at 0.85–0.90); otherwise Gemini. |
| `categorise-summary-jev.md` | Implemented: dedicated Choice policy | Inlines both shared policy fragments, preserves GitHub facts and actor identity. |
| `categorise-summary-jev-github.md` | Implemented: GitHub-mail variant of the Choice policy | Used when the sender is on GitHub or the thread has GitHub facts. Adds a commit-between-siblings preface and says the relay address is never the actor. The request also sends the facts as named state fields plus `senderRole`. |
| `check-phishing-only.md` | Choice: legitimate, phishing, insufficient evidence | Jev primary; uncertain/error → Gemini. Keep `confirm_phishing` on independent Gemini to avoid having the same model confirm itself. Preserve known ESP/link evidence rules and evaluate false positives as well as attacks. A static Jev verdict must not pretend to be a generated explanation. |
| `check-category-duplicate.md` | Choice over existing exact category IDs plus none | Pass ordered candidates as typed metadata; do not recover identity from prose. Test related-but-distinct categories. |
| `classify-contact-type.md` | Choice over all eight contact types | Preserve lead/customer/team/advisor/stranger/bot/partner/spammer distinctions and downstream confidence semantics. |
| `classify-email-type.md` | Four independent Nouls, personalization Score, urgency Choice | Automated, newsletter, cold outreach and out-of-office can overlap. Replace reasons with honest verdict statements or obtain Gemini explanations separately. |
| `detect-opt-out.md` | Noul: asks to stop automated replies | P(yes) is not independent confidence. Ambiguity must fall back, not silently become no opt-out. |
| `verify-distraction-phrase.md` | Noul over transcript and target meaning | Cover paraphrases, unrelated speech and transcription errors. |
| `check-custom-exclusion-rules.md` | Choice over exact rules plus no match | Return the original selected rule; never invent rule text. Test first/any matching rule semantics at both call sites. |
| `batch-priority-triage.md` | Independent Noul per thread | Use exact thread keys supplied by code. Uncertain/missing answers must cause analysis, not skipped work. |
| `incremental-priority-check.md` | Nouls for recalculation and category change; Score for urgency delta | Map ordered levels in code to the bounded -30..30 delta. Validate downstream skip behaviour. |
| `prioritise-email.md` | Independent urgency and goal-alignment Scores | Preserve the already assigned category. Keep explicit zero-urgency newsletter policy, deadlines and user context. Numeric levels need behavioural validation; generated rationales cannot be fabricated. |
| `derive-mcp-sender-tool.md` | Choice over valid tool/email-argument pairs plus none | Construct candidates from schemas; copy exact names. Selection alone must not execute a tool. |
| `merge-duplicate-categories.md` | Noul per candidate pair | Conservative grouping in code; do not assume transitive equivalence or merge broad-but-related categories. Preserve exact canonical/member names. |
| `search-ranking.md` | Per-candidate relevance Score | Promptfoo-only contract currently. Calculate recency adjustments, bounds and sorting in code; return all original indexes. Resolve the prompt's contradictory include-all vs filter requirements at the consumer boundary. |

The inline natural-language condition in `workflow-execution.service.ts` is another Jev Noul candidate (`evaluate_workflow_condition`), even though it is not a prompt file. Retain Gemini fallback and explicitly test its existing error behaviour before switching.

## Mixed decision and generation contracts

| Prompt | Work Jev can handle | Work still requiring generation or source-candidate construction |
| --- | --- | --- |
| `sanity-check-category-rule.md` | Accept/reject/revise Choice | Corrected rules, alternative category names and explanations. An accepted unchanged rule can return directly; revisions go to Gemini. |
| `assess-category-rule-value.md` | Separate sense/value/exclusion-needed judgments | Suggested exclusion phrases and user-facing explanations. |
| `check-tone-style.md` | Separate tone, attachment, timing and recipient-mismatch judgments | Rewrites and specific suggestions. A no-change gate must check every independent warning, not only tone. |
| `dispute-tone-check.md` | Accept/reject and exact existing-rule selections | Explanation and any new rule text. Never remove an unselected rule. |
| `validate-writing-example.md` | Eligibility judgment | Cleaning/redacting valid examples. Invalid inputs can be rejected directly with an honest fixed reason. |
| `detect-meeting-proposal.md` | Proposal-presence and booking-invitation Nouls | Date/time/topic extraction. Day-only proposals count; booking-link invitations are independent. Return empty details directly only when both are absent. |
| `extract-meeting-date-references.md` | Judge deterministic date-span candidates as meetings with recipient | Use the existing date parser to construct and resolve spans in the user's timezone, then copy source phrases. Candidate coverage and relative-date semantics need tests before replacing the current extractor. |
| `derive-rule-exclusions.md` | Select useful exclusion phrases from source candidates | Construct bounded ngrams from false positives, excluding true-positive matches; preserve phrase-length constraints. Do not ask Jev to invent strings. |
| `suggest-category-rules.md` | Validate/score proposed rules and select available sender/domain/topic candidates | Open-ended condition discovery and rule descriptions still need Gemini until candidate coverage is demonstrated. |
| `identify-custom-labels.md` | Select useful custom labels after deterministic system-label filtering | Cleaned names, emoji prefixes and descriptions. |
| `suggest-actions.md` | Independent action-eligibility judgments | Optional action titles, descriptions and free-form metadata. Preserve each action's required parameters; no action execution follows merely from a prediction. |
| `extract-action-items.md` | Gate whether actionable items exist | Task paraphrases, assignees and deadline extraction; use generation when items exist. |
| `incremental-summary.md` | Contact-type judgment and whether an update is material | Updated summary prose; avoid dropping material updates through an unvalidated gate. |
| `summarize-email-tldr.md` | Structured sentiment/meeting/contact judgments within the output | TL;DR prose. Splitting decisions must preserve all consumers and account for the extra calls. |
| `summarize-email-bullets.md` | Structured metadata judgments | Bullet text. |
| `summarize-email-actions.md` | Structured metadata judgments | Action-focused summary prose. |
| `summarize-email-batch.md` | Per-thread structured judgments | Summaries for each exact thread key. |
| `summarize-email-custom.md` | Applicable structured judgments | User-defined summary formats and prose. |
| `redact-names.md` | Select/name-type judgments over detected entity spans | Reliable span detection and exact replacement in code; the current unbounded extraction cannot be replaced with a single Choice. |

## Generation remains necessary

| Prompt | Reason |
| --- | --- |
| `suggest-proto-category.md` | Creates a new category name, description and reasoning after Other. Separate generation regression suite. |
| `generate-categories-from-other.md` | Discovers and describes new groups from Other mail. Jev can validate generated candidates afterward. |
| `consolidate-email-categories.md` | Broader restructuring and new descriptions, unlike exact duplicate selection. |
| `discover-user-context.md` | Discovers previously unknown goals, contacts, projects and context text. |
| `compress-user-context.md` | Rewrites context while retaining salient information. |
| `analyze-priority-feedback.md` | Learns and writes new preference/context statements. |
| `extract-common-questions.md` | Produces generalised questions and answers from threads. |
| `generate-reply.md` | New reply prose. |
| `generate-multiple-replies.md` | Multiple distinct reply drafts. |
| `generate-meeting-reply.md` | Scheduling reply prose. |
| `generate-follow-up.md` | Follow-up prose. |
| `generate-qa-answer.md` | Personalised answer text grounded in the knowledge base. |
| `generate-booking-title.md` | Concise novel meeting title. |
| `ask-ai-email.md` | Open-ended answers and drafts grounded in the current email. |
| `ask-ai-agent.md` | Open-ended dialogue and multi-step tool planning; individual bounded decisions may be extracted, but not the entire agent contract. |
| `search-query-conversion.md` | Promptfoo-only open-ended Gmail query construction. A deterministic parser plus selected spans is possible only with adequate grammar/candidate coverage. |
| `search-relevance-explanation.md` | User-facing explanation connecting query to evidence. |

`_shared/category-selection-rules.md` and `_shared/category-github-rules.md` are policy fragments, not standalone model calls. Both are already incorporated in the Jev category question.

## Inline prompts and other model calls

The file inventory alone is insufficient: these prompts are embedded in services and also need consideration before claiming a complete migration.

| Location | Decision |
| --- | --- |
| `summarization/summarization.helpers.ts` rule selection | Direct Choice over exact summarisation rules plus none. Strong Jev candidate; add an explicit operation ID and typed candidates rather than route by prompt text. |
| `priority/triage-suggestions.service.ts` triage action | Choice for 0–3 stars plus independent archive Noul. Compute baseline stars from priority in code; evaluate historical-pattern overrides. |
| `auto-responder/email-classifier.service.ts` inline custom exclusion fallback | Same exact-rule Choice as the file prompt; migrate both paths together. |
| `emails/email-search-ranking.service.ts` ranking (two call sites) | Actual production ranking is inline, while `search-ranking.md` is the test template. Share one Jev per-candidate Score implementation across both, with code-owned recency and filtering. |
| `emails/email-search-ranking.service.ts` query conversion and alternative queries | Remain generative; the file-based conversion prompt is currently test-only. |
| `workflows/workflow-execution.service.ts` conditions | Noul plus Gemini fallback; preserve execution boundary and failure semantics. |
| `workflows/workflow-variable-resolver.ts` variable resolution | Arbitrary user-written extraction tasks return strings; retain Gemini unless the variable schema offers bounded source candidates. |
| `follow-ups/follow-ups.service.ts` draft cleanup | Generative prose, retain Gemini. |
| `summarization/summarization.service.ts` and `llm-summarization.service.ts` custom/thread summaries | User-specified prose transformations, retain generation; structured judgments can be split. |
| `llm-search.service.ts` single/batch explanation wrappers | Prose explanations using the shared template; retain generation. |
| `category-shortlist.service.ts` | Uses embeddings and deterministic similarity sorting, not a chat prompt. No Jev migration required; it currently retains all candidates by default. |

The audit also found a concrete existing bug: `identifyCustomLabels` sent the literal prompt ID rather than the template and label list, and the template was absent from the prompt registry. This PR registers and renders it correctly with an offline regression test. Its generative provider is unchanged.

## Jev vs Gemini decision evaluation (test fixtures only)

`promptfoo/jev-decisions.cjs` runs each suite's existing fixtures, plus synthetic fixtures in `jev-synthetic-fixtures.cjs` for production prompts without a promptfoo config. It uses either raw Jev (`JEV_EVAL_MODE=jev`) or the baseline `gemini-3.1-flash-lite` at temperature 0 (`JEV_EVAL_MODE=gemini`). Assertions that need a model grader are excluded. Production routing is unchanged.

```bash
JEV_EVAL_ENV_FILE=.env JEV_EVAL_MODE=jev    JEV_EVAL_REPORT_DIR=/tmp/jev    node promptfoo/run-jev-evaluation.cjs
JEV_EVAL_ENV_FILE=.env JEV_EVAL_MODE=gemini JEV_EVAL_REPORT_DIR=/tmp/gemini node promptfoo/run-jev-evaluation.cjs
node promptfoo/analyse-jev-cascade.cjs /tmp/jev /tmp/gemini
```

`analyse-jev-cascade.cjs` replays the saved Jev answers to estimate a Jev-first cascade at several thresholds. A case stays on Jev only if every answer used in its output clears the threshold and no generated text is needed; otherwise it costs Jev plus Gemini. Both providers run at temperature 0, so this replay stands in for a live cascade run.

### Results (2026-10-04, `jev-1.13.0`, 139 cases)

| Route | Pass | Jev-only | Median ms | p95 ms | Tokens |
| --- | --- | --- | --- | --- | --- |
| Gemini only | 136 | 0 | 1,219 | 1,705 | 169K |
| Jev only | 121 | 139 | 302 | 417 | 237K |
| Cascade ≥0.5 | 137 | 105 | 323 | 1,837 | 302K |
| Cascade ≥0.7 | 137 | 93 | 334 | 1,857 | 319K |
| Cascade ≥0.8 | 138 | 83 | 345 | 1,887 | 334K |
| Cascade ≥0.9 | 137 | 60 | 1,244 | 1,971 | 362K |

| Suite | Jev | Gemini | Jev median ms | Gemini median ms |
| --- | --- | --- | --- | --- |
| check-phishing-only | 5/5 | 5/5 | 337 | 1,418 |
| classify-contact-type | 4/4 | 4/4 | 316 | 1,449 |
| classify-email-type | 6/6 | 6/6 | 295 | 1,562 |
| verify-distraction-phrase | 7/7 | 7/7 | 307 | 1,173 |
| incremental-priority-check | 7/7 | 7/7 | 303 | 1,420 |
| check-category-duplicate | 15/15 | 13/15 | 257 | 853 |
| derive-mcp-sender-tool | 4/4 | 4/4 | 328 | 1,205 |
| sanity-check-category-rule | 10/10 | 10/10 | 379 | 1,124 |
| assess-category-rule-value | 5/5 | 5/5 | 318 | 1,282 |
| suggest-actions | 5/5 | 5/5 | 319 | 1,499 |
| search-ranking | 3/3 | 3/3 | 332 | 1,053 |
| merge-duplicate-categories | 5/5 | 5/5 | 292 | 1,208 |
| dispute-tone-check | 3/3 | 3/3 | 347 | 1,358 |
| prioritise-email-prompts | 12/13 | 13/13 | 255 | 1,486 |
| detect-opt-out (synthetic) | 6/6 | 6/6 | 300 | 1,260 |
| evaluate-workflow-condition (synthetic) | 4/4 | 4/4 | 296 | 1,110 |
| check-custom-exclusion-rules (synthetic) | 3/3 | 3/3 | 314 | 1,178 |
| batch-priority-triage (synthetic) | 1/1 | 1/1 | 309 | 1,315 |
| validate-writing-example | 6/8 | 8/8 | 332 | 1,125 |
| check-tone-style | 7/11 | 11/11 | 298 | 1,211 |
| detect-meeting-proposal | 3/14 | 13/14 | 271 | 1,149 |

Findings:

- **Mixed contracts need Gemini.** 17 of Jev's 18 failures are cleaned writing samples, meeting date/time extraction and tone rewrites. The adapter flags all of them as needing generation, so the cascade always sends them to Gemini.
- **Bounded decisions: one Jev error.** It is a boundary miss: urgency 69 against a `>= 70` assertion, at confidence 0.79. Gemini's three errors are two duplicate-category false positives (bot vs human, umbrella vs sub-topic) that Jev gets right, plus one meeting-extraction miss.
- **0.9 is too strict for these decisions.** It sends 57% of cases to Gemini (median 1.2 s, against 0.35 s at 0.8) and loses accuracy, because one correct Jev duplicate answer (confidence 0.86) is replaced by Gemini's wrong one. 0.8 gave the best result here, but it is fitted to a single error in 139 cases. Choose thresholds per decision and risk, as TypeSafe recommends, and re-check them on held-out production-shaped data. The 0.9 categorisation threshold is a separate, single-Choice policy and is unchanged.
- **Why answers fall below the threshold:**
  - *Score confidence measures spread around the top level.* Probability split between adjacent levels (73% critical, 27% high → urgency 93) reads as 0.76 even though the numeric output barely moves. An expected-spread gate (≤0.5 level) was also tried; it did not improve on plain confidence.
  - *Genuinely ambiguous judgments.* Examples: rule-sanity accept vs revise at ~0.5, and whether a rule needs exclusions at ~0.6.
  - *Multi-question suites compound.* One low answer out of six sends the whole case to Gemini.
  - *Missing context.* Priority fixtures had no user goals, so goal alignment was a flat guess. The plan now sets alignment to 0 without goals or current work, matching the prompt's "No goals defined" policy. Two fixtures with goals were added to `prioritise-email-prompts.yaml` (Gemini and Jev both pass).
- **Tokens.** The plan first repeated the full rendered policy in every question. Sending it once in `state`, as TypeSafe recommends, cut Jev tokens 53% (504K → 237K) with unchanged decisions apart from the boundary case above. Jev still uses more tokens than Gemini on the same prompts, so latency is the measured gain; any cost gain depends on TypeSafe pricing.
- **Fixture fixes.** The synthetic workflow-condition and batch-triage fixtures now mirror the production prompt formats (`WorkflowExecutionService`, `PriorityAnalysisService`). Assertions tolerate fenced JSON because the promptfoo baseline does not use JSON mode.

Caveats: these are small regression sets, partly tuned during development, not held-out accuracy estimates.

## Migration checks

For each subsequent adapter, reuse production request/output code in promptfoo. Measure raw Jev and the actual Gemini fallback path independently; record fallback frequency, combined latency, token usage and API errors. Add malformed-response, timeout, threshold-boundary and missing-key tests. Do not treat concentrated probabilities as proof of correctness or permission to perform actions. Category fixtures are regressions used during tuning, not a held-out accuracy estimate.

## GitHub-mail Jev prompt (2026-11-30)

**Diagnosis.** Most of Jev's uncertainty on the heaviest account (100 categories) was one sibling pair: **PR Merged Notifications vs GitHub Bot PR Updates**, on human-authored, merged PRs delivered by `notifications@github.com`.

- Jev usually named the right category, but at 0.5–0.7 confidence: the relay address made the sender look like a bot, even though the facts line said the PR author and actor were human.
- Jev's prompt already carried the same rules and facts as Gemini's. The missing piece was making the actor explicit.

**Change.** Only GitHub mail is affected:

- Jev's state now carries the facts line split into named fields (`githubState`, `githubEvent`, `githubPrAuthor`, ...).
- It also carries `senderRole`, which names the human or bot that acted.
- The instructions gain a commit-between-siblings preface and say the relay address is never the actor.
- Other mail keeps the general prompt: the same preface lowered acceptance there (34.6% → 32.9% on the holdout).

**Replay.** 893 production threads the LLM step categorised in the last 30 days, on the account that makes about 97% of categorise calls:

- 593 were decided by Gemini after Jev declined, and are labelled with Gemini's pick.
- 254 were decided by Jev, and are labelled with its own pick.
- GitHub facts were rebuilt as production builds them.

Variants were tuned on 60% of rows and reported on a fixed 40% holdout. Each cell is acceptance @0.85 / agreement with the label when accepted.

| Holdout (348 rows) | Gemini-labelled (234) | Jev-labelled (96) | All | Jev input tokens |
| --- | --- | --- | --- | --- |
| Before | 5.1% / 58.3% | 75.0% / 100% | 25.9% / 93.3% | 7,062 |
| GitHub prompt (as shipped) | 32.9% / 90.9% | 80.2% / 100% | **46.0% / 95.0%** | 7,140 |

- **By sender**, GitHub mail went from about 4% to 70% accepted at 98% agreement. Non-GitHub mail is unchanged by construction.
- **Labelled `categorise-summary.yaml` fixtures:** 14/18 accepted, all correct, against 12/18 before.

**Rejected candidates (tune split):**

| Candidate | All rows: accepted / agreement | Why rejected |
| --- | --- | --- |
| Concise Jev-only policy (5.6K tokens) | 35.6% / 87.1% | Agreement fell |
| Tie-break preface alone | 30.6% / 93.4% | Little gain |
| Relay rule alone | 30.8% / 93.5% | Little gain |
| Named GitHub fields alone | 29.0% / 93.7% | No gain |

Only the combination moved Jev.

**What is left.** The remaining near-ties are near-duplicate categories in the user's taxonomy:
- Newsletters vs Marketing & Service Onboarding.
- Meetings & Events with external people vs Industry Events.
- Weekly Internal Progress Updates vs Automated Meeting Records.
- Order Fulfillment vs Shipping & Delivery.
- PR Merged Notifications vs Product Updates, for release PRs.

The scratch harness and its export are kept out of the repo, because the export is user email data.


## Two-stage categorisation (2026-11-28, behind `JEV_TWO_STAGE.IS_ENABLED`)

Production logs from the week to 2026-11-27 showed single-stage Jev accepting 32% of `categorise_summary` calls (302 of 940). 97% of those calls came from one account with 102 categories, where Jev's probability spreads across near-duplicate siblings. Two-stage asks for the taxonomy family first (`categorise-summary-jev-family.md`), then for the category inside it.

- Stage-1 options are the families, plus each category the taxonomy leaves unfamilied as its own option, plus Other.
- On the 85-category fixture taxonomy (`MANY-CAT[real85]`), that is 23 options instead of 86, and the largest family has 13 categories.
- Stage 2 declining hands Gemini only that family's categories. Stage 1 declining uses the unchanged Gemini path.

Replay with `node promptfoo/replay-jev-two-stage.cjs --fixtures`, or pass an export of production cases. On the 18 labelled `categorise-summary.yaml` fixtures, both paths were 100% correct on what they accepted:

| Path | Accepted |
| --- | --- |
| Single-stage | 13 |
| Two-stage | 12 |

The fixtures are easy, so they cannot show the gain production needs.

### Production replay (2026-11-30)

**Data.** 493 threads the LLM step categorised in the last 21 days on the 100-category account (101 options with Other).

- 290 were decided by Gemini after Jev declined, and are labelled with Gemini's pick.
- 160 were decided by Jev at ≥0.85, and are labelled with Jev's own pick, so they favour Jev.
- The replay has no GitHub facts.
- Family coverage: 84 of 100 categories are in a family, both in `user_contexts.familyId` and in the taxonomy. Stage 1 therefore offers 34 options instead of 101.

| Rows | Path | Accepted | Agree with label | Wrong category, same family | Wrong family |
| --- | --- | --- | --- | --- | --- |
| All 493 | Single-stage @0.85 | 33.9% | 92.2% | 2.4% | 5.4% |
| All 493 | Two-stage @0.85/0.85 | 30.2% | 92.6% | 1.3% | 6.0% |
| 290 Gemini-labelled | Single-stage | 5.2% | 46.7% | 20.0% | 33.3% |
| 290 Gemini-labelled | Two-stage | 4.8% | 64.3% | 7.1% | 28.6% |

- **The family question is not easy for Jev.** Stage 1 cleared 0.85 on only 47% of all rows, and on only 30% of the Gemini-labelled rows.
- **Lowering the stage-2 threshold is not supported.** On the Gemini-labelled rows, agreement at 0.5–0.85 stays at 50–65%.
- **The family-narrowed Gemini fallback is unsafe.** When stage 2 declined, the reference category was in the family on only 83% of rows. Narrowing would remove the right answer from Gemini's list on the remaining 17%.
- **Jev input is 6.5K tokens per case** for two-stage, against 7.0K for single-stage.

**Result: two-stage accepts fewer cases at the same agreement, so two-stage stays off.** Jev acceptance is limited by near-duplicate categories rather than the number of options: the family question is just as uncertain as the category question. Consolidating the taxonomy is the more promising lever.

## Priority shadow logging (2026-12-05)

Jev's priority decisions are rarely trusted: over 7 days, `prioritise-email-prompts` was accepted 17% of the time and `incremental-priority-check` 31%. Three properties of the confidence rule probably explain most of the gap:

- **Score confidence is the top level's probability.** A 73% critical / 27% high split (urgency 93) reads as 0.73, although the score barely moves.
- **Yes/no confidence is |2p−1|.** P(yes)=0.85 counts as 0.70.
- **Decision confidence is the minimum over every answer used**, so one weak answer sends the case to the fallback.

Nothing recorded whether the fallback agreed with Jev's below-threshold answers, so these rules could not be recalibrated. Decisions that set `shadow` on their definition (`jev-decisions/jev-decision.types.ts`) now write two content-free lines. Acceptance is unchanged. Both are written from `LLMCoreService.generateText`, so worker and prioritisation-Lambda traffic log the same way (`/ecs/bearlymail/worker`, `/aws/lambda/bearlymail-email-prioritiser`).

- **`[JEV-ANSWER-METRICS]`**, for every answer, accepted or not. Fields: `decision`, `outcome`, `confidence`, `threshold`, and `min_key` (the answer that set the minimum). Then, for each used answer key:
  - `.conf`: documented confidence;
  - `.p_yes`: raw P(yes), yes/no answers only;
  - `.points`: interpolated score, Score answers only;
  - `.sd`: standard deviation of the score in points;
  - `.adj`: probability within ±1 level of the top level.

  Use this line to count how many answers a looser rule would accept.
- **`[JEV-DECISION-SHADOW]`**, when Jev was below threshold and the fallback answered, or when an accepted answer was picked for the audit sample (see below). Fields:
  - `fallback_provider`: Nova and Gemini may agree differently;
  - `agreed`: accepting Jev would have given a materially equal outcome;
  - each side's values (`jev_*`, `fallback_*`), with per-field `*_agreed` flags;
  - the same per-answer metrics as the metrics line.

  Use this line to estimate accuracy for any band of any metric.

The `agreed` rules (`jev-decisions/priority-shadow-compare.ts`):

- **Prioritise:** urgency and goal alignment each within `SCORE_AGREEMENT_TOLERANCE_POINTS` (15, one Jev level).
- **Incremental:** the same `needsFullRecalc` verdict, and the urgency delta within 15 when the recalculation would be skipped.

Raw values are logged, so the tolerance can be changed afterwards. The prioritise prompt has no newsletter field, so the newsletter verdict appears only as Jev's `newsletter.p_yes`.

**How to read it.** Lines end in an ANSI colour code, so parse with regexes. Agreement by ±1-level urgency mass:

```
filter @message like "[JEV-DECISION-SHADOW]"
| parse @message /decision=(?<decision>[a-z_-]+) confidence=(?<confidence>[0-9.]+) min_key=(?<minKey>[A-Za-z]+) fallback_provider=(?<fallbackProvider>[a-z_-]+) agreed=(?<agreed>true|false)/
| parse @message /urgencyScore\.adj=(?<urgencyAdj>[0-9.]+)/
| filter decision = "prioritise-email-prompts"
| fields floor(urgencyAdj * 10) / 10 as band, if(agreed = "true", 1, 0) as agreedNum
| stats count(*) as answers, avg(agreedNum) as agreement by band
| sort band desc
```

Share a candidate rule would accept. Run it with and without the three rule filters and compare the counts:

```
filter @message like "[JEV-ANSWER-METRICS]"
| parse @message /decision=(?<decision>[a-z_-]+) outcome=(?<outcome>[a-z_]+)/
| parse @message /newsletter\.p_yes=(?<newsletterP>[0-9.]+)/
| parse @message /urgencyScore\.adj=(?<urgencyAdj>[0-9.]+)/
| parse @message /goalAlignmentScore\.adj=(?<goalAdj>[0-9.]+)/
| filter decision = "prioritise-email-prompts"
| filter newsletterP >= 0.85 or newsletterP <= 0.15
| filter not ispresent(urgencyAdj) or urgencyAdj >= 0.9
| filter not ispresent(goalAdj) or goalAdj >= 0.9
| stats count(*) as answers by outcome
```

### Incremental priority threshold

`incremental-priority-check` accepts Jev at 0.6 (`JEV_DECISIONS.INCREMENTAL_PRIORITY_MIN_CONFIDENCE`), not the standard 0.8. `[JEV-DECISION-SHADOW]` lines from 4 to 11 December 2026 (380 below-threshold answers, logging began 5 December, fallback Nova):

| Jev confidence | Answers | Nova agreed | Jev wanted a recalculation Nova didn't | Jev skipped one Nova wanted |
| -------------- | ------- | ----------- | -------------------------------------- | --------------------------- |
| 0.70–0.80      | 112     | 112 (100%)  | 0                                      | 0                           |
| 0.60–0.70      | 70      | 65 (93%)    | 5                                      | 0                           |
| 0.50–0.60      | 40      | 36 (90%)    | 4                                      | 0                           |
| 0.40–0.50      | 34      | 25 (74%)    | 9                                      | 0                           |
| below 0.40     | 124     | 68 (55%)    | 53                                     | 1 (confidence 0.06)         |

An unneeded recalculation costs one model call; a wrongly skipped one leaves a stale score, and the only one seen was at confidence 0.06. Where both sides skipped at 0.6 or above (174 answers), the urgency deltas were never more than 7 points apart. Nova is not ground truth, and accepted answers are still not re-checked, so re-run the band query below after the change to confirm the 0.6–0.8 band keeps behaving once it stops being logged as below-threshold.

**Unsure answers (2026-12-26).** An answer below 0.6 recalculates the thread instead of asking Gemini (`unsureOutput` in `jev-decisions/priority-and-tools.decisions.ts`), because Gemini said "recalculate" on 123 of 160 of them (18 to 25 December 2026). A 10% sample (`JEV_ACCEPTED_AUDIT`) still runs Gemini in the background, so this decision keeps writing `outcome=below_threshold` lines, at a tenth of the volume.

A rule is worth adopting when its extra accepts (the `below_threshold` rows it now passes) show high agreement on the shadow line in the same bands. Filter on `outcome=below_threshold` for this; the `outcome=accepted` rows come from the audit below. The doc comments on `JEV_ANSWER_METRICS_LOG_TAG` and `JEV_DECISION_SHADOW_LOG_TAG` (`jev-decisions/jev-decision-shadow.ts`) hold more queries: which answer blocks acceptance, and agreement by documented-confidence band.

## Cost-driven rollout: per-task switches (2026-12-11)

**Why.** Jev costs $0.042 per million input tokens and nothing for output. Gemini 3.1 Flash-Lite costs $0.25 / $1.50, and gemini-3.6-flash $0.75 / $3.75. A Jev-first cascade therefore saves money only in front of a Gemini call, and only when Jev answers more than about 1 call in 6 at Flash-Lite prices (about 1 in 20 at 3.6-flash prices). In front of Nova Micro ($0.035 / $0.14), Jev is no cheaper per input token: the priority, incremental-priority, contact-type and phishing-clearance gates buy latency and accuracy, not savings.

**Per-task switches.** Every decision asks Jev first whenever `TYPESAFE_AI_API_KEY` is set. A kind added to `JEV_DISABLED_DECISION_KINDS` (`server/src/constants/jev.constants.ts`) goes straight to its LLM. `JEV_DECISIONS_ENABLED=false` still turns everything off. (2026-12-12: the opt-in rollout and the `JEV_DECISIONS_OPT_IN` / `JEV_DECISIONS_DISABLED` env vars were removed. Tunables live in code because a ~30 minute deploy is fast enough; only emergency kill switches stay env vars. Both opt-in decisions are now on.)

**`[JEV-ROUTE]` line.** Every request that carries a decision logs one content-free line, whether or not Jev was asked:

```
[JEV-ROUTE] decision=detect-meeting-proposal operation=detect_meeting_proposal answered_by=jev jev=accepted jev_ms=241 jev_cost_usd=0.000160 fallback_ms=none
```

`jev` is `accepted`, `below_threshold`, `unsure_default` (Jev was unsure and the decision's `unsureOutput` answered), `needs_generation`, `error` or `skipped` (not asked). `answered_by` is `jev`, the fallback provider, or `none` when the fallback threw. The fallback's cost is on its own token_usage row (same operation, its own model), so the Token Usage dashboard shows each task's spend split by engine. The query is in `jev-decisions/jev-route-log.ts`.

**New decisions (opt-in until 2026-12-12, now on).**

| Kind | Call site | Jev answers alone | Still goes to the existing model |
| --- | --- | --- | --- |
| `detect-meeting-proposal` | `LLMReplyService.detectMeetingProposal` (Gemini Flash-Lite, 12K-char prompt) | the latest email confidently proposes no meeting | a likely or uncertain proposal: the prompt extracts time, timezone and booking flag |
| `sanity-check-category-rule` | `CategoryRuleSanityService.checkRule`, thinking pass only (gemini-3.6-flash with thinking) | the rule is confidently sound as written | reject (must name the better category), revise (must write the revision), or uncertain |

Fixture results (2026-12-11, `jev-1.13.0`, gate at 0.8). The meeting-proposal suite gained 10 synthetic everyday-mail cases: 7 that are not proposals, and 3 short real ones that must reach the prompt.

| Suite | Cases | Jev answered alone | Correct when Jev answered | Gemini alone | Median latency Jev / Gemini | Input tokens Jev / Gemini |
| --- | --- | --- | --- | --- | --- | --- |
| detect-meeting-proposal | 25 | 10 (all non-proposals) | 10/10 | 25/25 | 239 / 694 ms | 3,801 / 3,373 |
| sanity-check-category-rule | 10 | 2 (both sound rules) | 2/2 | 10/10 | 253 / 785 ms | 2,493 / 2,027 |

Gemini here is Flash-Lite at temperature 0. Production sanity checks use gemini-3.6-flash with thinking, which costs more per call than this run.

**Candidates not moved**, and why:

- `suggest_proto_category`: runs on Gemini for every email that ends up Other. It also writes the name and description of a new category, so a Jev gate could only answer "stays Other" or "existing category X". It needs a production replay before it is trusted.
- `assess_category_rule_value`, `derive_rule_exclusions`, `extract_action_items`, `suggest_actions` and the summaries run on Nova Micro, so Jev saves nothing there.
- `match_summarization_rule`, `suggest_triage_action` and `ask_ai_email` have no live callers.
- `confirm_phishing` stays on independent Gemini by design.

## Accepted priority answers audit (2026-12-12)

Accepted priority answers were never compared with anything, so their accuracy was unknown. In the week to 2026-12-11, 250 of the 261 accepted `prioritise-email-prompts` answers were the newsletter shortcut, and lowering the `incremental-priority-check` threshold to 0.60 (PR #617) moves its whole 0.60–0.80 band out of the shadow log.

Decisions that define `shadow` now audit a sample of their accepted answers, the same way categorisation does:

- The sample rate is `JEV_ACCEPTED_AUDIT.sampleRate()` (10%), shared with categorisation; `0` turns it off for both.
- Jev's answer is returned at once. The fallback runs in the background (`JevDecisionAttempt.auditAccepted`), is costed as `jev_decision_audit`, and never reports its provider to the caller.
- Users on their own AI account are never audited, so their key is not spent on BearlyMail's measurement.
- The result is a `[JEV-DECISION-SHADOW]` line ending in `outcome=accepted`. Earlier lines have no `outcome` and are all below threshold.

Accuracy of accepted answers, per decision:

```
filter @message like "[JEV-DECISION-SHADOW]" and @message like "outcome=accepted"
| parse @message /decision=(?<decision>[a-z_-]+) confidence=(?<confidence>[0-9.]+) .* agreed=(?<agreed>true|false)/
| parse @message /newsletter\.p_yes=(?<newsletterP>[0-9.]+)/
| stats count(*) as answers, avg(if(agreed = "true", 1, 0)) as agreement by decision, newsletterP >= 0.5 as newsletterShortcut
```

In the prioritisation Lambda the background call may be frozen when the handler returns, so some audits finish on a later invocation or are lost; the sample there is smaller than the rate implies.
