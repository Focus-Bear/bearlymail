---
paths:
  - "server/src/**/*.ts"
  - "client/src/**/*.{ts,tsx}"
---

# More mistakes reviewers keep fixing

This continues the list "Mistakes reviewers keep fixing" in `CLAUDE.md`. It is a file of its own because `CLAUDE.md`
is already far above the 40,000 characters from which Claude Code warns. The rules come from a review of the pull
requests opened from 25 to 28 December 2026.

27. **When a fix makes a step work that always failed before, say in the PR which existing data starts to act.** Give
    the step the guards of its siblings: an age limit, the user's own addresses, its own output coming back through a
    sync. (#672: replies of workflow rules, for Gmail.)

28. **Store the type or id of a list item, not its index.** The user can edit the list afterwards. (#672: results
    linked to the steps of a rule.)

29. **A fallback text meant for a log must not reach a person.** Let the step fail instead. (#672: a reply with "[AI
    could not resolve: ...]" in it.)

30. **Reading dates from text** (all from #671):
    - A check for "this is only a time" rules out the day, the month and the weekday ("15th July at 9am" became 15
      June).
    - The first match of chrono may cover only part of the text. Look at what it skipped before you use the date
      ("Monday the 15th" became the coming Monday).
    - Test combinations of the parts, in English and Spanish, not only the examples of the ticket.
    - Test "in 2 weeks" across a clock change with `TZ` set: such a date can carry today's UTC offset.
    - A mocked result has every field of the real one. Without `text` a later rule failed only in the tests.

31. **Jev and the routing between models:**
    - A check that has its own copy of a production rule must call the production function. (#668: the gate in CI
      still accepted at a confidence of 0.8 while the server accepted on the spread of the scores.)
    - Before a new score replaces an old one, search every constant it is compared with. The same ranking isn't
      enough. (#668: urgency 90 decides whether an email leaves its batch early.)
    - A helper that returns 0 for "no data" can't feed a rule in which 0 means "certain". (#668)
    - Before you loosen the rule for accepting an answer, run the labelled cases with the new rule and name the newly
      accepted ones that are wrong. (#668: two of nine. CI has the Jev key and prints what Jev answered.)
    - A question that is asked only to measure something must not fail the real answer: leave its bad answer out
      instead of throwing. (#669)

32. **When a change alters who answers or what happens, correct every comment, test title and document that
    describes the old way in the same PR.** Search for the names of both models. (#670: the comment at the prompt
    and the routing table still sent unsure checks to Gemini.)

33. **A test checks what its title promises, and everything the caller uses of the answer.** (#673: the "should NOT
    recalculate" cases never look at the urgency change that the server then applies.)
