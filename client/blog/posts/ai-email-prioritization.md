---
title: "AI Email Prioritization: How It Decides What Matters"
description: "AI email prioritization ranks mail by sender, content and your past behavior. See how scores and thresholds work, and how to fix a bad ranking."
date: 2026-12-25
category: ai-email
keyword: ai email prioritization
keywords: [email prioritization ai, ai prioritize emails, ai email priority score]
imageAlt: "A pedestrian traffic light showing green walking figures on a city street, with trees and old buildings behind it"
takeaways:
  - "Most systems combine four kinds of signal: who sent it, what it says, how you have behaved before, and what you have told the system you care about."
  - "A priority score is a prediction. The threshold, the point where mail counts as important, decides how many mistakes you get and of which kind."
  - "Google reported about 80% accuracy for its original Priority Inbox model, and found that personalizing the model cut its errors."
  - "Correct the system with its own controls. Quietly ignoring a bad ranking may teach it nothing, or the wrong thing."
  - "Use fixed rules for the few senders you can never miss, and the score for everyone else."
faq:
  - q: "How does AI decide which emails are important?"
    a: "It looks for patterns that predicted importance before. Common signals are your history with the sender, words in the subject and body, whether you started the thread, whether the message was sent to you alone, and which emails you open, answer or archive. Newer tools also read the meaning of the message and compare it with instructions you give."
  - q: "Can Copilot prioritize my emails in Outlook?"
    a: "Outlook had a Copilot feature called Prioritize my inbox, but a Microsoft 365 Message Center notice says it is being retired, with removal due to finish by the end of March 2027. Focused Inbox still separates likely important mail. Copilot chat can also flag, pin or move messages, and create inbox rules, when you ask it to."
  - q: "Why does Gmail mark unimportant emails as important?"
    a: "Usually because your behavior looks like interest. Opening a sender's emails often is a signal, even if you only skim them. Hover over the importance marker to see the reason Gmail gives, then click the marker to change it. Repeating that for the same sender teaches Gmail your preference more clearly than ignoring the messages."
  - q: "How long does it take for AI to learn my email priorities?"
    a: "There is no standard figure, and vendors rarely publish one. A tool that analyzes past mail can start with a reasonable guess, while one that learns only from new mail needs time. Plan on correcting it daily for the first two weeks, then judge the results. Written instructions and sender rules work sooner than learned behavior."
quote: "Blue star for urgent, yellow for lower priority: that was my system in Gmail, and it didn't tell me nearly enough. So I built a spreadsheet that scored flagged emails by sender and keyword, then raised the score the longer each one had waited. Old emails stop being shiny long before they stop mattering."
cta:
  heading: "A score for every email, and a line you can plan around"
  text: "BearlyMail rates each message from 0 to 100 and learns categories from your mail. Its Action view lists your starred to-dos in priority order. It works on top of Gmail, Outlook and Zoho Mail."
  inline: "In BearlyMail the line sits at 75. Email scoring 75 or more comes straight through, and non-urgent mail waits for delivery times you choose, two to four times a day."
---

AI email prioritization is software predicting how much each message deserves your attention, then ranking your inbox to match. It bases the prediction on four kinds of signal: who sent the email, what it says, how you have treated similar mail before, and any goals or instructions you have given it. The result is a score or a label, and a threshold decides which side of the line each message falls on.

When a ranking is wrong, one of those signals misled it. Find out which and you can usually fix it: a rule for the sender, a clearer instruction, or a small move of the threshold. Product details below are as of December 2026.

## What signals does AI email prioritization use?

Few vendors publish the details. Google is a helpful exception. In 2010, three of its engineers described [the learning behind Gmail Priority Inbox](https://research.google.com/pubs/archive/36955.pdf), which ranked mail by the probability that you would act on it. The paper describes hundreds of inputs in a few groups. The table below adapts those groups and adds a row for instructions, which newer tools accept.

| Signal | What the system asks | Where it misleads |
| --- | --- | --- |
| Sender | How often do you read or answer this person? | New senders have no history |
| Content | Does the wording resemble mail you acted on? | Marketing copies urgent language |
| Thread | Did you start this, or reply earlier? | Old threads can drift off topic |
| Your behavior | Do you open, answer, star or archive mail like this? | Opening out of curiosity looks like interest |
| Your instructions | Does it match a goal, rule or sender you named? | Instructions go out of date |

The last row is where newer tools differ most from older ones. A language model can work with a sentence such as "I am hiring a designer this month, so treat applications as high priority". A statistical model had to wait until you had opened enough applications to notice the pattern.

Products describe their own signals briefly. Gmail says its [importance markers](https://support.google.com/mail/answer/186543?hl=en) consider who you email and how often, what you open and reply to, keywords in mail you usually read, and what you star, archive or delete. Google says AI Inbox [identifies VIPs](https://blog.google/products-and-platforms/products/gmail/gmail-is-entering-the-gemini-era/) from how often you email someone, whether they are in your contacts, and relationships it infers from message content. Outlook's [Focused Inbox](https://support.microsoft.com/en-us/outlook/mail/focused-inbox-for-outlook) looks at the people and mail you interact with, and filters out bulk and automated messages.

## From signals to a score

The system combines the signals into one estimate. Some products show it to you as a number. Others show only the outcome: a yellow marker, a "Focused" tab, a "to respond" label.

Here is a made-up example on a 0 to 100 scale.

| Email | Pushes the score up | Pushes it down | Score |
| --- | --- | --- | --- |
| Client asks to move tomorrow's call | Frequent contact, sent only to you, has a deadline | None | 91 |
| Colleague shares meeting notes | Known sender | Sent to 14 people, no question | 48 |
| "Final notice: your discount ends tonight" | Urgent wording | Bulk mail, never answered | 12 |
| Unknown person asks about your services | Sent only to you, contains a question | No history | 58 |

The last row is the interesting one. It could be your next customer or a sales pitch, and the system is honestly unsure. Middle scores are where most of the disagreement between you and the software will be, so they are the place to look first when you review its work.

Treat the number as a rough position in a queue. For deciding what to read first, a 74 and a 71 are the same.

## Why the threshold matters more than the score

A ranking becomes useful once there is a line: above it, mail reaches you now, and below it, mail waits. Moving that line trades one kind of mistake for another.

- **Lower the threshold** and you miss fewer important emails, but more noise gets through.
- **Raise the threshold** and your inbox is quieter, but more important messages end up below the line.

There is no correct setting for everyone. Google's engineers wrote that users varied hugely in how much important mail they wanted to see, and that this could not be worked out from their actions. People had to adjust the line themselves.

Choose yours by asking what a miss would cost. Someone on call for a service, or in the middle of a house purchase, should set it low. A researcher protecting writing time can set it high. To test your setting, read the 20 messages just below the line. If you would have wanted three or more of them straight away, lower it. If you would have wanted none, try raising it.

If your tool has no adjustable threshold, you can get a similar effect with sender rules and by deciding how often you check the lower group.

<!-- cta -->

## How accurate is it?

We found no independent accuracy test of the current products. The best public evidence is old, and comes from the company that built the system it measured.

In the 2010 paper, Google reported accuracy of about 80%, plus or minus 5 points, using its own definition of importance (whether people acted on the message). Because the threshold was tuned to avoid false alarms, its rate of misses (important mail ranked as unimportant) was three to four times its rate of false alarms. The authors argue that many of those misses were harmless, since people also open mail they consider unimportant.

Two other results are more useful in practice:

- **Personalizing helped.** On messages that users had marked by hand, the error rate was 45% for a single global model, 38% with a personal model, and 31% with a personal model and personal threshold. These were mostly emails the system had already got wrong, so the rates are far higher than for ordinary mail. The direction is what counts: your corrections and your threshold improve the result.
- **The time saved was modest.** Google employees who used Priority Inbox spent 6% less time reading mail overall, and 13% less time reading unimportant mail, than colleagues who received similar volumes. It was an internal comparison and people were not described as randomly assigned, so other differences could play a part.

Newer models read language far better than a 2010 system did. That does not tell you how they perform on your mail, so test them there.

## How to correct a bad ranking

Work through these in order. The first ones have the clearest effect.

1. **Use the tool's own correction control.** In Gmail, hover over the importance marker to see why a message was marked, then click the marker to change it. In Outlook, right-click a message, choose **Move**, and pick **Always move to Focused inbox** or **Always move to Other inbox** to apply the choice to future mail from that sender.
2. **Write a rule for a sender you must never miss.** A filter does not guess. This is the right fix for your manager, your child's school or a key client.
3. **Update your written instructions.** If your tool accepts them, replace vague lines ("important work emails") with specific ones ("messages from anyone at Northwind about the March launch"). Remove projects that have ended.
4. **Change what you open.** If you regularly open a newsletter out of habit, a system that learns from behavior reads that as interest. Unsubscribe, or filter it to a reading folder.
5. **Move the threshold.** If many different kinds of important mail are landing just below the line, the line is the problem.

Give each change a week before you judge it. If you change three things at once, you will not know which one worked.

## What it cannot know

Prioritization works from your mailbox. Much of what makes an email important is somewhere else: a conversation in the hallway, a worry about a colleague, a promise you made on the phone. The software also cannot tell what you *want* to matter. Left alone, a system that learns from behavior will rank mail according to what you have always responded to, including habits you are trying to break.

That gives you two jobs to keep. Tell the system about changes it cannot see, and make the final judgment yourself. If everything on your short list still feels equally urgent, the criteria in [how to prioritize emails](/blog/how-to-prioritize-emails/) and the [Eisenhower matrix for email](/blog/eisenhower-matrix-for-email/) will help more than another adjustment to the tool.

<!-- quote -->

## Which tools prioritize email?

[Gmail's Priority Inbox](/blog/gmail-priority-inbox/) and Outlook's [Focused Inbox](/blog/outlook-focused-inbox/) are built in and are a sensible place to start. Be careful with older advice about Copilot's "Prioritize my inbox" in Outlook. Microsoft's help pages still describe it, but a [Message Center notice](https://mc.merill.net/message/MC1519861), which we read through a public archive, says it is being withdrawn, with removal due to finish by the end of March 2027.

Among dedicated tools, [SaneBox](https://www.sanebox.com/) moves less important mail to folders, and [Superhuman Mail](https://superhuman.com/products/mail) splits the inbox and adds automatic labels. BearlyMail, which publishes this blog, scores each email and uses the score to decide when it reaches you.

When you compare them, ask three questions. Can I see why an email was ranked this way? Can I correct it in one step? Where does low-priority mail go, and will I remember to look there? The process around the ranking, including a daily check for misses, is in [AI email triage](/blog/ai-email-triage/).

## A five-minute tune-up

1. Write down five senders you can never miss, and create a filter or rule for each.
2. Look through the last two days of low-priority mail and find one mistake. Correct it with the tool's own control.
3. Find one sender that is ranked too high because you open its mail out of habit. Unsubscribe or filter it.
4. Set a reminder to repeat steps 2 and 3 in a week.

For more on what to hand over to software, browse the [AI and email](/blog/category/ai-email/) articles.

## Sources

- Aberdeen, D., Pacovsky, O., and Slater, A. (2010). [The Learning Behind Gmail Priority Inbox](https://research.google.com/pubs/archive/36955.pdf). Google.
- Google (2026). [Importance markers in Gmail](https://support.google.com/mail/answer/186543?hl=en). Gmail Help.
- Google (2026). [Gmail is entering the Gemini era](https://blog.google/products-and-platforms/products/gmail/gmail-is-entering-the-gemini-era/).
- Microsoft (2026). [Focused Inbox for Outlook](https://support.microsoft.com/en-us/outlook/mail/focused-inbox-for-outlook). Microsoft Support.
- Microsoft 365 Message Center (2026). [MC1519861: Outlook Copilot Prioritize feature will be retired](https://mc.merill.net/message/MC1519861) (public archive copy).
- Vendor pages, read December 2026: [SaneBox](https://www.sanebox.com/) and [Superhuman Mail](https://superhuman.com/products/mail).
