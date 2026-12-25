---
title: "AI Email Prioritization: How It Decides What Matters"
description: "AI email prioritization ranks work mail by sender, content and past behavior. See how scores work, how to fix a bad ranking, and instructions to paste in."
date: 2026-12-25
category: ai-email
keyword: ai email prioritization
keywords: [email prioritization ai, ai prioritize emails, ai email priority score]
imageAlt: "A pedestrian traffic light showing green walking figures on a city street, with trees and old buildings behind it"
takeaways:
  - "The ranking draws on four kinds of signal: who sent it, what it says, how you have behaved before, and what you have told the system you care about."
  - "A priority score is a prediction. The threshold, the point where mail counts as important, decides how many mistakes you get and of which kind."
  - "Google reported about 80% accuracy for its original Priority Inbox model, and found that personalizing the model cut its errors."
  - "Correct the system with its own controls, or with written instructions like the set below. Quietly ignoring a bad ranking may teach it nothing, or the wrong thing."
  - "Use fixed rules for the few senders you can never miss, and the score for everyone else."
faq:
  - q: "How does AI decide which emails are important?"
    a: "It looks for patterns that predicted importance before. Common signals are your history with the sender, words in the subject and body, whether you started the thread, and which emails you open, answer, star or archive. Newer tools also read the meaning of the message and compare it with instructions you give."
  - q: "Can Copilot prioritize my emails in Outlook?"
    a: "Not for much longer. The Copilot feature that did this, Prioritize my inbox, is being withdrawn, and Microsoft expects to finish by the end of March 2027. Focused Inbox still separates likely important mail. If you have a work or school account, you can also ask Copilot chat, in English, to flag, pin or move messages or to create an inbox rule."
  - q: "Why does Gmail mark unimportant emails as important?"
    a: "Gmail learns partly from what you do. If you keep opening a sender's emails, even to skim them, that counts as interest. On a computer, hover over the importance marker to see the reason, then click the marker to change it. For a sender that Gmail always gets wrong, set up a filter with the action Never mark it as important."
  - q: "How long does it take for AI to learn my email priorities?"
    a: "No vendor we checked publishes a figure. A tool that analyzes past mail can start with a reasonable guess, while one that learns only from new mail needs time. Plan on correcting it daily for the first two weeks, then judge the results. Written instructions and sender rules work sooner than learned behavior."
quote: "Blue star for urgent, yellow for lower priority: that was my system in Gmail, and it didn't tell me nearly enough. So I built a spreadsheet that scored flagged emails by sender and keyword, then raised the score the longer each one had waited. Old emails stop being shiny long before they stop mattering."
cta:
  heading: "A score for every email, and a line you can plan around"
  text: "BearlyMail gives each email a priority score and lists your starred to-dos by priority. Compare its ranking with your own during the 7-day trial, and correct the scores you disagree with, because it learns from that."
  inline: "BearlyMail, our own app, draws the line at 75. A message that scores 75 or higher is let in at once. Less urgent mail is kept back for the delivery times you picked, two to four a day."
---

AI email prioritization is software predicting how much each message deserves your attention, then ranking your inbox to match. It bases the prediction on four kinds of signal: who sent the email, what it says, how you have treated similar mail before, and any goals or instructions you have given it. The result is a score or a label, and a threshold decides which side of the line each message falls on.

When a customer's cancellation notice ranks below a webinar invitation, one of those signals misled the software. Each has its own fix: a rule for the sender, [a clearer instruction](#instructions-you-can-paste), a change in what you open, or a small move of the threshold. Product details below are as of December 2026.

## What signals does AI email prioritization use?

Few vendors publish the details. Google did in 2010, when three of its engineers described [the learning behind Gmail Priority Inbox](https://research.google.com/pubs/archive/36955.pdf), which ranked mail by the probability that you would act on it. The table below puts the paper's many hundred inputs into simpler groups, and adds a row for instructions, which newer tools accept.

| Signal | What the system asks | Where it misleads |
| --- | --- | --- |
| Sender | How often do you read or answer this person? | New senders have no history |
| Content | Does the wording resemble mail you acted on? | Marketing copies urgent language |
| Thread | Did you start this, or reply earlier? | Old threads can drift off topic |
| Your behavior | Do you open, answer, star or archive mail like this? | Opening out of curiosity looks like interest |
| Your instructions | Does it match a goal, rule or sender you named? | Instructions go out of date |

The last row is where newer tools differ most from older ones. A language model can work with a sentence such as "I am hiring a designer this month, so treat applications as high priority". A statistical model had to wait until you had opened enough applications to notice the pattern.

Gmail says its [importance markers](https://support.google.com/mail/answer/186543?hl=en) consider who you email and how often, what you open and reply to, keywords in mail you usually read, and what you star, archive or delete. Google says AI Inbox [identifies VIPs](https://blog.google/products-and-platforms/products/gmail/gmail-is-entering-the-gemini-era/) from how often you email someone, whether they are in your contacts, and relationships it infers from message content. Outlook's [Focused Inbox](https://support.microsoft.com/en-us/outlook/mail/focused-inbox-for-outlook) looks at the people and mail you interact with, and filters out bulk and automated messages.

## From signals to a score

The system combines the signals into one estimate. Some products show it as a number, others only as an outcome: a yellow marker, a "Focused" tab, a "to respond" label.

Here is a made-up example on a 0 to 100 scale.

| Email | Pushes the score up | Pushes it down | Score |
| --- | --- | --- | --- |
| Client asks to move tomorrow's call | Frequent contact, a thread you started, a deadline | None | 91 |
| Colleague shares meeting notes | Known sender | You read these but never answer | 48 |
| "Final notice: your discount ends tonight" | Urgent wording | Bulk mail, never answered | 12 |
| Unknown person asks about your services | Asks a question, reads like mail you answer | No history | 58 |

The last row could be your next customer or a sales pitch, and the system cannot tell. Middle scores are where the software is least sure, so look there first when you review its work.

Treat the number as a rough position in a queue. For deciding what to read first, a 74 and a 71 are the same.

## Why the threshold matters more than the score

A ranking becomes useful once there is a line: above it, mail reaches you now, and below it, mail waits. Moving that line trades one kind of mistake for another.

- **Lower the threshold** and you miss fewer important emails, but more noise gets through.
- **Raise the threshold** and your inbox is quieter, but more important messages end up below the line.

Google's engineers wrote that users varied hugely in how much important mail they wanted to see, and that this could not be worked out from their actions. People had to move the line themselves, by marking several messages in the same direction.

Choose yours by asking what a miss would cost. Someone who supports customers by email, or who is waiting for a signed contract this week, should set it low. A researcher protecting writing time can set it high. To test your setting, read the 20 messages just below the line. If one of them came from somebody who could not wait, write a rule for that sender. If you would have wanted three or more straight away, lower the line. If you would have wanted none, try raising it.

If your tool has no threshold you can adjust, sender rules and a fixed time to check the lower group have a similar effect.

<!-- cta -->

## How accurate is it?

We found no independent accuracy test of the current products. The best public evidence is old, and comes from the company that built the system it measured.

In the 2010 paper, Google reported accuracy of about 80%, plus or minus 5 points, using its own definition of importance (whether people acted on the message). Because of where the threshold was set, the rate of misses (important mail ranked as unimportant) was three to four times the rate of false alarms. The authors argue that many of those misses were harmless, since people also open mail they consider unimportant.

Two other results are more useful in practice:

- **Personalizing helped.** On messages that users had marked by hand, the error rate was 45% for a single global model, 38% with a personal model, and 31% with a personal model and personal threshold. These were mostly emails the system had already got wrong, so the rates are far higher than for ordinary mail.
- **The time saved was modest.** About 2,000 Google employees who used Priority Inbox spent 6% less time reading mail overall, and 13% less time reading unimportant mail, than colleagues who received similar volumes. The paper does not say that people were assigned at random, so other differences could play a part.

Newer models read language far better than a 2010 system did. How they do on your mail, only a test will show.

## How to correct a bad ranking

Work through these in order.

1. **Use the tool's own correction control.** In Gmail on a computer, hover over the importance marker to see why a message was marked, then click the marker to change it. In new Outlook or on the web, right-click a message, choose **Move**, and pick **Always move to Focused inbox** or **Always move to Other inbox** to cover future mail from that sender. Classic Outlook calls these **Always Move to Focused** and **Always Move to Other**.
2. **Write a rule for a sender you must never miss.** A rule does not guess. Do this for your manager, your largest customers and whoever processes your payments. The steps are in [the ten-minute tune-up](#a-ten-minute-tune-up).
3. **Update your written instructions.** If your tool accepts them, replace vague lines ("important work emails") with ones that name a person, a topic or a date. Remove projects that have ended.
4. **Change what you open.** If you open a newsletter out of habit, a system that learns from behavior reads that as interest. Unsubscribe, or filter it to a reading folder. Gmail can also be told to stop learning from what you do, with [a setting for importance markers](/blog/gmail-priority-inbox/).
5. **Move the threshold.** If many different kinds of important mail are landing just below the line, the line is the problem.

Change one thing at a time, and give it a week before you judge it.

## Instructions you can paste

This set is for an invented manager at a small software company. Change the names, then paste it into any tool that takes plain-English instructions.

> **Put first:** anyone at Northwind until the contract is signed. Any customer who mentions canceling, an outage or a refund. A job candidate who needs an answer by a date. A teammate who cannot continue until I review something.
> **Can wait until the afternoon:** threads where I am only copied and nobody asks me anything, meeting notes, status updates.
> **Put last:** newsletters, webinar invitations, cold sales email, and automatic notices from GitHub or Jira that do not mention me.
> **If you are not sure,** put it first.

Each line names something the software can find in an email: a company, a word, a deadline, your place on the cc line. Keep the last line for the first few weeks, while you learn what it gets wrong. GitHub notices are easier to [filter by the reason they were sent](/blog/engineering-manager-email/) than to score.

## What it cannot know

Prioritization works from your mailbox. Much of what makes an email important is somewhere else: a conversation in the hallway, a worry about a colleague, a promise you made on the phone. The software also cannot tell what you *want* to matter. Left alone, a system that learns from behavior will rank mail according to what you have always responded to, including habits you are trying to break.

That gives you two jobs to keep. Tell the system about changes it cannot see, and make the final judgment yourself. If everything on your short list still feels equally urgent, the criteria in [how to prioritize emails](/blog/how-to-prioritize-emails/) and the [Eisenhower matrix for email](/blog/eisenhower-matrix-for-email/) will help more than another adjustment to the tool.

<!-- quote -->

## Which tools prioritize email?

[Gmail's Priority Inbox](/blog/gmail-priority-inbox/) and Outlook's [Focused Inbox](/blog/outlook-focused-inbox/) are built in, so try those first. Do not build a routine on Copilot's "Prioritize my inbox". Microsoft's help pages still describe it, but [a notice to administrators](https://mc.merill.net/message/MC1519861) (we read a public copy) says it should be gone by the end of March 2027.

Among dedicated tools, [SaneBox](https://www.sanebox.com/) moves less important mail to folders, and [Superhuman Mail](https://superhuman.com/products/mail) splits the inbox and adds automatic labels. BearlyMail, our own product, scores each email and uses the score to decide whether it waits for the next delivery. Click a score to see what went into it and to correct it. It is a separate app in your browser, for Gmail, Microsoft 365 and Zoho Mail. Once the 7-day trial ends, an account without a paid plan gets scores on its first 100 emails of the month, and later ones arrive unscored. All three need access to your mailbox, so on a work account send [this message to IT](/blog/ai-email-assistant/#a-message-to-it-you-can-copy) first.

When you compare them, ask three questions. Can I see why an email was ranked this way? Can I correct it in one step? Where does low-priority mail go, and will I remember to look there? The process around the ranking, including a daily check for misses, is in [AI email triage](/blog/ai-email-triage/). If you want summaries and to-dos as well, read [what an AI inbox does](/blog/ai-inbox/).

## A ten-minute tune-up

1. Write down the senders you can never miss, ten at most. In Gmail on a computer, one filter covers them all. Search for `from:(ana@example.com OR billing@example.com)` with your own addresses, then click **Show search options** and **Create filter**. Check **Star it** and **Always mark it as important**, and click **Create filter** again. In Outlook, use the **Always move to Focused inbox** choice described above for each sender.
2. Look through the last two days of low-priority mail and find one mistake. Correct it with the tool's own control.
3. Find one newsletter that ranks too high because you open it out of habit, and unsubscribe.
4. Repeat step 2 once a day. After two weeks, decide whether you trust the ranking enough to keep it. If you are on a 7-day trial, compare the mistakes of day one with those of day seven before you pay.

Ranking is only one job you can hand over. [AI for email management](/blog/ai-for-email-management/) covers the others.

## Sources

- Aberdeen, D., Pacovsky, O., and Slater, A. (2010). [The Learning Behind Gmail Priority Inbox](https://research.google.com/pubs/archive/36955.pdf). Google.
- Google (2026). [Importance markers in Gmail](https://support.google.com/mail/answer/186543?hl=en). Gmail Help.
- Google (2026). [Gmail is entering the Gemini era](https://blog.google/products-and-platforms/products/gmail/gmail-is-entering-the-gemini-era/).
- Microsoft (2026). [Focused Inbox for Outlook](https://support.microsoft.com/en-us/outlook/mail/focused-inbox-for-outlook). Microsoft Support.
- Microsoft 365 Message Center, via public archive (October 2026). [MC1519861: Copilot Prioritize feature will be retired](https://mc.merill.net/message/MC1519861).
- Vendor pages, read December 2026: [SaneBox](https://www.sanebox.com/) and [Superhuman Mail](https://superhuman.com/products/mail).
