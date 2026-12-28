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
  - "Give the few senders you can never miss a fixed rule, and count the machines that report failures among them. Leave everyone else to the score."
faq:
  - q: "How does AI decide which emails are important?"
    a: "It looks for patterns that predicted importance before. Common signals are your history with the sender, words in the subject and body, whether you started the thread, and which emails you open, answer, star or archive. Newer tools also read the meaning of the message and compare it with instructions you give."
  - q: "Can Copilot prioritize my emails in Outlook?"
    a: "Not for much longer. The Copilot feature that did this, Prioritize my inbox, is being withdrawn, and Microsoft expects to finish by the end of March 2027. Focused Inbox still separates likely important mail. If you have a work or school account, you can also ask Copilot chat, in English, to flag, pin or move messages or to create an inbox rule."
  - q: "Why does Gmail mark unimportant emails as important?"
    a: "Gmail learns partly from what you do. If you keep opening a sender's emails, even to skim them, that counts as interest. On a computer, hover over the importance marker to see the reason, then click the marker to change it. For a sender that Gmail always gets wrong, set up a filter with the action Never mark it as important."
  - q: "How long does it take for AI to learn my email priorities?"
    a: "Allow two weeks. A tool that analyzes past mail can start with a reasonable guess, while one that learns only from new mail needs time. Correct it every day for those two weeks, then judge the results. Written instructions and sender rules work sooner than learned behavior."
---

When software puts one email above another, it is predicting how much each of them deserves your attention. That is all AI email prioritization is. It bases the prediction on four kinds of signal: who sent the email, what it says, how you have treated similar mail before, and any goals or instructions you have given it. The result is a score or a label, and a threshold decides which side of the line each message falls on.

When a customer's cancellation notice ranks below a webinar invitation, one of those signals misled the software. Each has its own fix: a rule for the sender, [a clearer instruction](#instructions-you-can-paste), a change in what you open, or a small move of the threshold. Product details below are as of December 2026.

## Ninety-seven emails that nobody acted on

Ninety-seven emails went out at Knight Capital before the stock market opened on August 1, 2012. The trading firm's own system sent them to certain employees, and they identified an error. They weren't meant as alerts, and they weren't treated as any. [A law firm's summary of the case](https://www.wilmerhale.com/en/insights/client-alerts/knight-capital-settles-rule-15c3-5-violations-with-sec-agrees-to-pay-12-million) says that "they were generally not reviewed upon receipt."

Then the market opened. Within 45 minutes a router running old, discontinued code had turned 212 small customer orders into more than four million, and the trading loss came to over $460 million. Knight later paid $12 million to settle charges by the Securities and Exchange Commission, which saw in those emails an opening to put things right.

The emails weren't the whole cause. They do show what a ranking has to get right. Put 97 messages like those in front of software that goes by sender and habit, and they sink. A machine sent them. Nobody writes back to a machine, and you may have stopped opening its mail months ago. Of the four signals, only the content is on their side.

So let the score rank most of your mail, and don't let it rank the mail you can never afford to miss. That gets a short list of senders, machines included, and a fixed rule. The rest of this article is about making better guesses for everything else.

## What signals does AI email prioritization use?

Few vendors publish the details. Google did in 2010, when three of its engineers described [the learning behind Gmail Priority Inbox](https://research.google.com/pubs/archive/36955.pdf), which ranked mail by the probability that you would act on it. The table below puts the paper's many hundred inputs into simpler groups, and adds a row for instructions, which newer tools accept.

| Signal | What the system asks | Where it misleads |
| --- | --- | --- |
| Sender | How often do you read or answer this person? | New senders have no history, and nobody answers a machine |
| Content | Does the wording resemble mail you acted on? | Marketing copies urgent language |
| Thread | Did you start this, or reply earlier? | Old threads can drift off topic |
| Your behavior | Do you open, answer, star or archive mail like this? | Opening out of curiosity looks like interest |
| Your instructions | Does it match a goal, rule or sender you named? | Instructions go out of date |

The last row is where newer tools differ most from older ones. A language model can work with a sentence such as "I am hiring a designer this month, so treat applications as high priority". A statistical model had to wait until you had opened enough applications to notice the pattern.

Gmail says its [importance markers](https://support.google.com/mail/answer/186543?hl=en) consider who you email and how often, what you open and reply to, keywords in mail you usually read, and what you star, archive or delete. Google says AI Inbox [identifies VIPs](https://blog.google/products-and-platforms/products/gmail/gmail-is-entering-the-gemini-era/) from how often you email someone, whether they are in your contacts, and relationships it infers from message content. Outlook's [Focused Inbox](https://support.microsoft.com/en-us/outlook/mail/focused-inbox-for-outlook) looks at the people and mail you interact with, and filters out bulk and automated messages.

## From signals to a score

The system combines the signals into one estimate. Some products show it as a number, others only as an outcome: a yellow marker, a "Focused" tab, a "to respond" label.

Picture five emails that arrive before lunch, scored on a scale from 0 to 100.

| Email | Pushes the score up | Pushes it down | Score |
| --- | --- | --- | --- |
| Client asks to move tomorrow's call | Frequent contact, a thread you started, a deadline | None | 91 |
| Unknown person asks about your services | Asks a question, reads like mail you answer | No history | 58 |
| Colleague shares meeting notes | Known sender | You read these but never answer | 48 |
| "Your payment to a supplier was declined" | Reports a failure | Sent by a machine, never answered | 39 |
| "Final notice: your discount ends tonight" | Urgent wording | Bulk mail, never answered | 12 |

The unknown person could be your next customer or a sales pitch, and the system cannot tell. Middle scores are where the software is least sure, so look there first when you review its work.

The declined payment is Knight's problem at office size. It ranks below the meeting notes, and it is the one that gets expensive if it waits until Friday. Learning from your replies won't fix that, because you never reply to a payment system. A rule will.

Treat the number as a rough position in a queue. For deciding what to read first, a 74 and a 71 are the same.

## Why the threshold matters more than the score

A ranking becomes useful once there is a line: above it, mail reaches you now, and below it, mail waits. Moving that line trades one kind of mistake for another.

- **Lower the threshold** and you miss fewer important emails, but more noise gets through.
- **Raise the threshold** and your inbox is quieter, but more important messages end up below the line.

Google's engineers wrote that users varied hugely in how much important mail they wanted to see, and that this could not be worked out from their actions. People had to move the line themselves, by marking several messages in the same direction.

Choose yours by asking what a miss would cost. Someone who supports customers by email, or who is waiting for a signed contract this week, should set it low. A researcher protecting writing time can set it high. To test your setting, read the 20 messages just below the line. If one of them came from somebody who could not wait, write a rule for that sender. If you would have wanted three or more straight away, lower the line. If you would have wanted none, try raising it.

The right line also moves with your week. When a tender is due on Friday, lower the line on Monday and put "raise it again" in your calendar for the Monday after. Five noisy days are a fair price while one late answer could cost you the job. What suits your worst week shouldn't become the setting for the year.

If your tool has no threshold you can adjust, sender rules and a fixed time to check the lower group have a similar effect.

> Want a ranking that shows its reasons? In BearlyMail, our own app, you can open any score, see what pushed it up or down, and argue with it. [Try BearlyMail free](/login)

## How accurate is it?

The best public evidence is old, and it comes from the company that built the system it measured.

In the 2010 paper, Google reported accuracy of about 80%, plus or minus 5 points, using its own definition of importance (whether people acted on the message). Because of where the threshold was set, the rate of misses (important mail ranked as unimportant) was three to four times the rate of false alarms. The authors argue that many of those misses were harmless, since people also open mail they consider unimportant.

Two other results are more useful in practice:

- **Personalizing helped.** On messages that users had marked by hand, the error rate was 45% for a single global model, 38% with a personal model, and 31% with a personal model and personal threshold. These were mostly emails the system had already got wrong, so the rates are far higher than for ordinary mail.
- **The time saved was modest.** About 2,000 Google employees who used Priority Inbox spent 6% less time reading mail overall, and 13% less time reading unimportant mail, than colleagues who received similar volumes. The paper does not say that people were assigned at random, so other differences could play a part.

Newer models read language far better than a 2010 system did. To find out how one does on your mail, keep a tally for two weeks, starting with [the ten-minute tune-up](#a-ten-minute-tune-up).

## How to correct a bad ranking

Work through these in order.

1. **Use the tool's own correction control.** In Gmail on a computer, hover over the importance marker to see why a message was marked, then click the marker to change it. In new Outlook or on the web, right-click a message, choose **Move**, and pick **Always move to Focused inbox** or **Always move to Other inbox** to cover future mail from that sender. Classic Outlook calls these **Always Move to Focused** and **Always Move to Other**.
2. **Write a rule for a sender you must never miss.** A rule does not guess. Do this for your manager, your largest customers, and any machine that writes only when something has failed: the payment system, the backups, the monitoring on your website. Those are your 97 emails. The steps are in [the ten-minute tune-up](#a-ten-minute-tune-up).
3. **Update your written instructions.** If your tool accepts them, replace vague lines ("important work emails") with ones that name a person, a topic or a date. Remove projects that have ended.
4. **Change what you open.** If you open a newsletter out of habit, a system that learns from behavior reads that as interest. Unsubscribe, or filter it to a reading folder. Gmail can also be told to stop learning from what you do, with [a setting for importance markers](/blog/gmail-priority-inbox/).
5. **Move the threshold.** If many different kinds of important mail are landing just below the line, the line is the problem.

Change one thing at a time, and give it a week before you judge it.

### What to write when it buried somebody's email

Sooner or later a message that mattered will sit below the line for two days, and the person who sent it will have noticed. Answer the question first, then apologize, and leave the software out of it. You chose the software.

> Hi Dana, yes to the 14th. I'm sorry this took two days. Your email landed in a pile I check less often, and I've changed that, so it won't happen to your mail again. If something can't wait, call me on [number].

Then make the third sentence true. Write the rule for Dana's address before you press send.

## Instructions you can paste

This set suits a manager at a small software company. Change the names, then paste it into any tool that takes plain-English instructions.

> **Put first:** anyone at Northwind until the contract is signed. Any customer who mentions canceling, an outage or a refund. A job candidate who needs an answer by a date. A teammate who cannot continue until I review something. Any automatic message that says a payment, a backup or a sign-in failed.
>
> **Can wait until the afternoon:** threads where I am only copied and nobody asks me anything, meeting notes, status updates.
>
> **Put last:** newsletters, webinar invitations, cold sales email, and automatic notices from GitHub or Jira that do not mention me.
>
> **If you are not sure,** put it first.

Each line names something the software can find in an email: a company, a word, a deadline, your place on the cc line. Keep the last line for the first few weeks, while you learn what it gets wrong. Give anything temporary an end date, such as "Northwind, until June 30", or you will still be reading their newsletter first in October. GitHub notices are easier to [filter by the reason they were sent](/blog/engineering-manager-email/) than to score.

## What it cannot know

Prioritization works from your mailbox. Much of what makes an email important is somewhere else: a conversation in the hallway, a worry about a colleague, a promise you made on the phone. The software also cannot tell what you *want* to matter. Left alone, a system that learns from behavior will rank mail according to what you have always responded to, including habits you are trying to break.

That gives you two jobs to keep. Tell the system about changes it cannot see, and make the final judgment yourself. If everything on your short list still feels equally urgent, the criteria in [how to prioritize emails](/blog/how-to-prioritize-emails/) and the [Eisenhower matrix for email](/blog/eisenhower-matrix-for-email/) will help more than another adjustment to the tool.

So somebody still has to say what counts. Jeremy Nagel, who founded BearlyMail, ranks his to-do list with a formula, and the formula runs on a number he puts in by hand:

> "Figuring out which of the tasks to delay is the hard part. The aim of the Opportunity score is to make the decision numerical. I rate tasks from 'Doesn't matter at all' (1) to 'Absolute gamechanger' (10) upfront. Later on I don't need to rethink it - I've set the opportunity level and the formula takes care of ranking tasks."
>
> Jeremy Nagel, Founder of BearlyMail

Do the same for your mail. Decide once, in writing, which customer or project is this month's gamechanger, and make it the first line of your instructions. The software can do the ranking after that, and you are spared having the same argument with yourself over every email.

## Which tools prioritize email?

[Gmail's Priority Inbox](/blog/gmail-priority-inbox/) and Outlook's [Focused Inbox](/blog/outlook-focused-inbox/) are built in, so try those first. Do not build a routine on Copilot's "Prioritize my inbox". Microsoft's help pages still describe it, but [a notice to administrators](https://mc.merill.net/message/MC1519861) (we read a public copy) says it should be gone by the end of March 2027.

Among dedicated tools, [SaneBox](https://www.sanebox.com/) moves less important mail to folders, and [Superhuman Mail](https://superhuman.com/products/mail) splits the inbox and adds automatic labels. BearlyMail, our own product, is a separate app in your browser that scores each email and holds what isn't urgent for set delivery times ([details below](#how-bearlymail-scores-your-email-and-how-to-correct-it)). All three need access to your mailbox, so on a work account send [this message to IT](/blog/ai-email-assistant/#a-message-to-it-you-can-copy) first.

When you compare them, ask three questions. Can I see why an email was ranked this way? Can I correct it in one step? Where does low-priority mail go, and will I remember to look there? The process around the ranking, including a daily check for misses, is in [AI email triage](/blog/ai-email-triage/). If you want summaries and to-dos as well, read [what an AI inbox does](/blog/ai-inbox/).

## A ten-minute tune-up

1. Write down the senders you can never miss, ten at most, machines included. In Gmail on a computer, one filter covers them all. Search for `from:(ana@example.com OR billing@example.com)` with your own addresses, then click **Show search options** and **Create filter**. Check **Star it** and **Always mark it as important**, and click **Create filter** again. In Outlook, use the **Always move to Focused inbox** choice described above for each sender.
2. Look through the last two days of low-priority mail and find one mistake. Correct it with the tool's own control.
3. Find one newsletter that ranks too high because you open it out of habit, and unsubscribe.
4. Repeat step 2 once a day, and make a tally mark for each mistake that would have cost you something. After two weeks, decide whether you trust the ranking enough to keep it. If you are on a 7-day trial, compare the mistakes of day one with those of day seven before you pay.

Ranking is only one job you can hand over. [AI for email management](/blog/ai-for-email-management/) covers the others.

## How BearlyMail scores your email, and how to correct it

Every email in our own product wears a badge such as "High Priority (42)". BearlyMail is an email client that sits in your browser, on top of Gmail or Google Workspace, Microsoft 365 or Zoho Mail. The number is a running total with no fixed top, so don't compare it with the 0 to 100 scale above. The same four signals go into it:

| Signal | What it does to the score | What you can change |
| --- | --- | --- |
| Who sent it | Someone on your VIP list adds 25 points. A senior job title, such as director, adds 15 | Your VIP list |
| What it says | The AI rates how urgent it is. An angry or upset email can gain up to 30 points. Newsletters score lower | What you call urgent |
| How you've behaved | An email you have read and not starred loses 15. Give one sender your top star twice, and they join the VIP list | What you star |
| What you've told it | The AI rates how closely the email fits your goals and projects | The goals and projects you name at setup |

You change the list and your idea of urgent under Settings, Guide Our AI. Now take the cancellation notice from the top of this page. If an upset customer on your VIP list wrote it, those two facts alone can add 55 points. The webinar invitation has nobody to speak for it.

**There are two lines.** An email that reaches 75 comes through within minutes, and so does time-critical mail, such as word that this afternoon's meeting is off. The rest waits for the next of two to four deliveries a day, at times you pick. After that, the screen opens on whatever scored 30 or more, and the Priority filter brings up the rest. The 75 is fixed. To get a sender across it, change what's in the right-hand column.

**It will get some wrong.** A stranger's first email has only its wording to go on, and a "Head of Partnerships" with something to sell collects 15 points for seniority like anyone else. Click the badge to see what was counted, and use the form there to correct it, because it learns from that. Or block the sender, which settles the matter.

Nothing rings when an email crosses the line, so a system that can lose money in 45 minutes should be set up to phone somebody. Scoring means reading, too. Google, OpenAI, Amazon and TypeSafe AI process your mail to do it, and [our privacy page](/privacy) is the one to send to IT.

The 7-day trial needs no card. After that, $5 a month (the Starter plan) pays for scores on 3,000 emails. With no plan at all, the first 100 emails each month get a score, and later ones arrive without one.

[Try BearlyMail free](/login)

## Sources

- WilmerHale (2013). [Knight Capital Settles Rule 15c3-5 Violations with SEC, Agrees to Pay $12 Million](https://www.wilmerhale.com/en/insights/client-alerts/knight-capital-settles-rule-15c3-5-violations-with-sec-agrees-to-pay-12-million).
- Aberdeen, D., Pacovsky, O., and Slater, A. (2010). [The Learning Behind Gmail Priority Inbox](https://research.google.com/pubs/archive/36955.pdf). Google.
- Google (2026). [Importance markers in Gmail](https://support.google.com/mail/answer/186543?hl=en). Gmail Help.
- Google (2026). [Gmail is entering the Gemini era](https://blog.google/products-and-platforms/products/gmail/gmail-is-entering-the-gemini-era/).
- Microsoft (2026). [Focused Inbox for Outlook](https://support.microsoft.com/en-us/outlook/mail/focused-inbox-for-outlook). Microsoft Support.
- Microsoft 365 Message Center, via public archive (October 2026). [MC1519861: Copilot Prioritize feature will be retired](https://mc.merill.net/message/MC1519861).
- Vendor pages, read December 2026: [SaneBox](https://www.sanebox.com/) and [Superhuman Mail](https://superhuman.com/products/mail).
