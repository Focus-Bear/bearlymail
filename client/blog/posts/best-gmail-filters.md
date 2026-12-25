---
title: "12 Gmail Filters That Sort Your Inbox for You"
description: "The best Gmail filters for a work inbox: 12 recipes to paste, with exact queries for receipts, tool alerts, calendar replies, Cc mail and key people."
date: 2026-12-25
category: gmail
keyword: best gmail filters
keywords: [gmail filters, useful gmail filters, gmail filter examples, how to create filters in gmail]
imageAlt: "Water being poured from a copper kettle into a coffee filter, seen from above"
takeaways:
  - "The best filters catch predictable mail: receipts, newsletters, calendar replies, tool alerts and Cc copies."
  - "Paste each query into the main search box first. If the results contain mail you would miss, tighten the query before you save the filter."
  - "Label and archive, and leave the delete action alone. Search can still find an archived mistake, while Trash empties after 30 days."
  - "Keep unpaid bills, security warnings and outage alerts out of any filter that skips the inbox."
  - "Begin with three filters. Pair the ones that clear mail away with one that lifts mail from key people, and check what they caught after seven days."
faq:
  - q: "How do I create a filter in Gmail?"
    a: "On a computer, click Show search options in the Gmail search box, enter your criteria, and click Create filter at the bottom of the window. Check the boxes for what you want done with matching mail, for example adding a label or keeping it out of the inbox, then click Create filter again. Google only describes these steps for a computer, so use a browser."
  - q: "Do Gmail filters apply to old emails?"
    a: "They can. When you choose the filter's actions, check Also apply filter to matching conversations before you click Create filter. Existing mail that fits the search then gets the same treatment. Forwarding is the exception: a filter that forwards mail only affects new messages. Run the query as a normal search first so you know what will change."
  - q: "Can a Gmail filter use more than one sender?"
    a: "Yes. Separate the addresses with OR in capital letters, and wrap them in parentheses if you use the search box: from:(ana@example.com OR ben@example.com). You can also use curly brackets, as in {from:ana@example.com from:ben@example.com}. Both mean that a message from any of the listed people will match."
  - q: "How do I edit or delete a Gmail filter?"
    a: "On a computer, click Settings, then See all settings, then the Filters and Blocked Addresses tab. Find the filter and click Edit or Delete. After an edit, click Continue and then Update filter to save it. To confirm a deletion, click OK."
  - q: "Can I share my Gmail filters with a colleague?"
    a: "Yes. Under Settings, See all settings, Filters and Blocked Addresses, check the box next to each filter you want to pass on and click Export at the bottom. Gmail gives you an .xml file. Your colleague goes to the same page, clicks Import filters, chooses the file, clicks Open file and then Create filters. Any filter that contains your own address needs editing afterward."
---

The best Gmail filters for a work inbox do two jobs. They lift mail from the few people you cannot keep waiting, and they move mail you can recognize without opening it (receipts, newsletters, calendar replies, tool alerts) out of the inbox and under a label. Below are 12 recipes, each with a query to paste and the action to choose.

You do not need all 12. If you have five minutes, set up [recipe 9](#9-key-people) with the addresses of your manager and your biggest client. If you have ten, pick the three that fit your job from the list under the table.

## One rule for 728 emails, and the exception it needed

Scott Hanselman, who works at Microsoft and writes a blog, [recommends one rule for email](https://www.hanselman.com/blog/one-email-rule-have-a-separate-inbox-and-an-inbox-cc-to-reduce-email-stress-guaranteed). If you are on the To line, it stays in your inbox. If you were only copied, in Cc or Bcc, it goes to a folder called "Inbox - CC". He opens the inbox a few times a day and the copies a few times a week. "They aren't Take Action Now emails," he writes.

His example is the pile that met him after a week away. It held 728 emails, and eight of them had been sent directly to him. (That may not be typical, he admits.) One rule, and 720 emails are out of the way.

Then a reader spoke up for the boss. If your manager copies you on something, you want it in your inbox, rule or no rule. Hanselman agreed.

So one rule became two. The first clears away mail that is only for your information. The second stops the first from hiding somebody you can't keep waiting. The 12 recipes below are versions of those two. [Recipe 6](#6-mail-where-you-are-only-copied) is Hanselman's, and [recipe 9](#9-key-people) is his reader's.

## All 12 Gmail filters at a glance

| Filter | Leaves the inbox? | Risk of hiding something |
| --- | --- | --- |
| [1. Receipts](#1-receipts-and-order-confirmations) | Yes | Low, but high if you add `invoice` and pay bills by hand |
| [2. Chosen newsletters](#2-newsletters-you-want-to-read-later) | Yes | Low |
| [3. Unsubscribe link](#3-everything-with-an-unsubscribe-link) | Not at first | High |
| [4. Tool alerts](#4-alerts-from-tools) | Yes | Medium |
| [5. Drive shares](#5-files-shared-from-google-drive) | No | None |
| [6. Cc only](#6-mail-where-you-are-only-copied) | No | None |
| [7. Routine RSVPs](#7-routine-rsvps) | Yes | Low |
| [8. Calendar changes](#8-replies-that-change-your-plans) | No | None |
| [9. Key people](#9-key-people) | No | None |
| [10. Never Spam](#10-a-sender-that-keeps-landing-in-spam) | No | None, but may let junk or a forged sender in |
| [11. Plus address](#11-sign-ups-with-a-plus-address) | Yes | Medium, because renewal notices and failed payments go there too |
| [12. Outside your company](#12-people-outside-your-company) | No | None |

Which three to start with depends on your job:

- **Founder:** 9 for investors and your largest customers, 12 for everyone else who writes from outside the company, 1 for receipts.
- **Product manager:** 9 for your manager and key customers, 4 for alerts from the issue tracker, 6 for threads you are only copied on.
- **Engineering manager:** 9 for your manager and tech leads, 4 for GitHub and build alerts, 7 for RSVPs.
- **Consultant or freelancer:** 9 for current clients, 1 for receipts, 11 for the software you sign up for.
- **Executive assistant, or anyone who sets up a lot of meetings:** 9 for the people you support, 7 and 8 for calendar mail.

Recipe 9 is in every set because it cannot hide anything: it adds a mark and a star, and the message stays where it was. Filters are only part of each job, so we have separate articles on email for [founders](/blog/founder-email-management/), [product managers](/blog/product-manager-email/), [engineering managers](/blog/engineering-manager-email/), [freelancers](/blog/email-management-for-freelancers/) and [executive assistants](/blog/email-management-for-executive-assistants/).

## How to add any of these Gmail filters

Filters are built [on a computer](https://support.google.com/mail/answer/6579?hl=en):

1. Paste the query into the Gmail search box and press Enter. Read the results.
2. If they look right, click **Show search options** in the search box.
3. Click **Create filter** at the bottom of the window.
4. Check the boxes for the actions listed in the recipe.
5. To treat existing mail the same way, check **Also apply filter to matching conversations**.
6. Click **Create filter**.

Step 1 matters most. A filter does exactly what its search says, so the search results are your preview. Scan at least a page of them for anything you would have been upset to miss.

The [full set of actions](https://support.google.com/mail/answer/90559?hl=en) includes skipping the inbox, marking as read, starring, labeling, forwarding, deleting, never sending to Spam, sending a template, marking as important (or never important) and assigning a category. No recipe below uses the delete action. Mail in Trash is [gone for good after 30 days](https://support.google.com/mail/answer/7401?hl=en), so a slightly wrong filter could destroy something before you noticed. Archived mail stays searchable.

In the recipes, replace anything at `example.com` with a real address. Create the label first, or while you save the filter.

## The best Gmail filters for clearing clutter

### 1. Receipts and order confirmations

```text
subject:(receipt OR "order confirmation" OR "payment received")
```

**Actions:** Apply the label `receipts`, Skip the Inbox (Archive it).

This one earns its keep when you file expenses, and again at tax time. The word `invoice` is missing on purpose, because a bill you still have to pay should stay in front of you. Add `OR invoice` only if all your bills are paid automatically. A tighter version names the suppliers you buy from, which also avoids catching a message titled "Please confirm receipt": `from:(billing@example.com OR orders@example.com)`. Either way, open the label once a week. If there is a receipt for something you did not buy, you want to know early.

### 2. Newsletters you want to read later

```text
from:(news@example.com OR digest@example.org OR weekly@example.net)
```

**Actions:** Apply the label `read-later`, Skip the Inbox (Archive it).

List the newsletters you enjoy by address. Everything you do not enjoy should be [unsubscribed from](/blog/how-to-unsubscribe-from-emails/), not filtered. A filter hides an unwanted sender, but the mail keeps coming.

### 3. Everything with an unsubscribe link

```text
unsubscribe -from:(boss@example.com OR client@example.com)
```

**Actions:** Apply the label `bulk`. Leave Skip the Inbox off for the first week.

Bulk mail often contains the word "unsubscribe", which makes this a wide net. It is also the riskiest recipe here. It can catch conference tickets, renewal notices, account warnings and a colleague forwarding a newsletter. Run it as label-only until you have built up the list of exceptions after `-from:`.

If you use Gmail's tabs, you may not need it. Google sorts marketing into [Promotions](https://support.google.com/mail/answer/3094499?hl=en) already.

### 4. Alerts from tools

```text
from:(alerts@example.com OR notifications@example.com) -"mentioned you" -"assigned to you"
```

**Actions:** Apply the label `tools`, Skip the Inbox (Archive it).

Project trackers, monitoring services and shared documents can send dozens of messages a day. The two exclusions keep alerts about you in the inbox. Open one of those emails and copy the exact phrase it uses, since each tool words it differently. If the same address also sends security warnings, billing notices or outage alerts, exclude their wording too, or label without archiving. An alert that is never useful is better turned off in the tool itself.

For GitHub you can paste this version as it is. GitHub [names the reason for each email in a Cc address](https://docs.github.com/en/subscriptions-and-notifications/reference/email-notification-headers), so a filter can pick out activity in repositories you only watch, new commits, and issues being opened or closed:

```text
from:notifications@github.com {cc:subscribed@noreply.github.com cc:push@noreply.github.com cc:state_change@noreply.github.com}
```

Review requests, mentions and assignments stay in your inbox. Our article on [email for engineering managers](/blog/engineering-manager-email/) lists the other reasons and covers Jira.

### 5. Files shared from Google Drive

```text
from:drive-shares-dm-noreply@google.com
```

**Actions:** Apply the label `shared-files`.

The address comes from [Google's own list of work filters](https://support.google.com/a/users/answer/9300019?hl=en). We would leave these in the inbox, because a shared file often comes with a request attached. Archive them too if shares arrive all day and people normally tell you about them elsewhere.

### 6. Mail where you are only copied

```text
cc:you@example.com -to:you@example.com
```

**Actions:** Apply the label `cc`. Leave it in the inbox.

This is Hanselman's rule with the brakes on. We label the copies and leave them in the inbox at first, because people do put questions to someone they have copied. The label lets you pass over these messages while you deal with mail addressed to you, then read them together at the end of the day. It suits people in large project threads. If your team is careless about who goes in the To line, the label will tell you little, so read the first 20 search results before you save it. If the search finds nothing although you know people copy you, remove the `-to:` part and search for `cc:` on its own.

After a month, if nothing under `cc` has needed you the same day, go as far as he does: edit the filter, check **Skip the Inbox (Archive it)** as well, and open the label on two fixed days a week. Take your manager out of the filter first, with a minus sign, the way recipe 3 leaves out `boss@example.com`.

Sooner or later someone will copy you on a question and wonder why you never answered. Hanselman suggests a reply that asks for the To line next time, for example:

> Sorry, I've only just seen this. Email I'm copied on goes into a pile that I read on Tuesdays and Fridays. When you have a question for me, put me on the To line and I'll see it the same day.

## Gmail filters for calendar email

Emails sent by Google Calendar carry a hidden header that Gmail can search. Google publishes [the full list of tokens](https://support.google.com/calendar/answer/17366804?hl=en), so you can separate routine replies from ones that need attention. Replies that come from another calendar app may not have the header, and those will still reach your inbox.

If a search below finds no replies, the emails may be switched off. In Google Calendar on a computer, open **Settings**, click your calendar's name, then **Other notifications**, and check that "Event responses" is set to **Email**.

### 7. Routine RSVPs

```text
(header:X-Google-Calendar-Notification:rsvpAccepted OR header:X-Google-Calendar-Notification:rsvpTentative) -header:X-Google-Calendar-Notification:rsvpWithNote -header:X-Google-Calendar-Notification:rsvpProposeNewTime
```

**Actions:** Skip the Inbox (Archive it).

A plain "yes" or "maybe" is already visible on the event in your calendar. The two exclusions leave any reply that says more in your inbox, such as a "yes" with the note "I have to leave at 3".

Declines are not in the query, so they stay in your inbox. Google's own version of this filter also archives declines that have no note. New invitations are untouched too, which is an advantage over the older recipe that matches `invite.ics`.

### 8. Replies that change your plans

```text
(header:X-Google-Calendar-Notification:rsvpProposeNewTime OR header:X-Google-Calendar-Notification:rsvpWithNote OR header:X-Google-Calendar-Notification:roomDeclined)
```

**Actions:** Apply the label `calendar-check`, Star it.

These are the calendar emails that need a decision: someone proposed another time, left a note, or your room fell through.

## Gmail filters that protect important mail

Filters can lift mail up as well as clear it away. One or two of these make the others safer to use.

### 9. Key people

```text
from:(manager@example.com OR client@example.com OR partner@example.com)
```

**Actions:** Always mark it as important, Star it.

This is the exception Hanselman's reader asked for. It goes by the sender, so your manager's email gets its star whether you were on the To line or only copied. Keep the list to people whose mail you would want to see the same day. Five is plenty. Once 30 people are on it, it stops telling you anything. If several people at one client write to you, `from:(*@example.org)` with that client's domain covers them all. If you use [Gmail Priority Inbox](/blog/gmail-priority-inbox/), the important mark helps their mail reach the top section.

The star gives you a ready-made list with `is:starred`. If stars are already your to-do list, apply a label such as `key-people` instead, because some of this mail will need nothing from you.

We left out Never send it to Spam, because someone who forges your manager's address would get the same free pass.

### 10. A sender that keeps landing in Spam

```text
from:(*@example.org)
```

**Actions:** Never send it to Spam.

Try the simpler fixes first. Open Spam, select the message and click **Not spam**, or add the sender to your contacts. According to Google, [either one](https://support.google.com/mail/answer/1366858?hl=en) keeps that sender's future mail out of Spam. The same page says that a company administrator can also set rules that mark mail as spam. If that is what happened, ask them.

The filter is for a client or industry body that writes from several addresses at one domain. Copy the domain from a real message and check the spelling. A message that forges the domain will get through as well, so do not do this for a bank, or for anyone who sends you invoices. Never use it for a public mail domain such as gmail.com, or you would be waving through strangers.

## Gmail filters that sort by address

### 11. Sign-ups with a plus address

```text
to:you+vendors@example.com
```

**Actions:** Apply the label `vendors`, Skip the Inbox (Archive it).

Gmail delivers mail sent to your address with [a plus sign and a word added](https://support.google.com/a/users/answer/9282734?hl=en) before the @. Give `you+vendors@example.com` to software vendors and `you+events@example.com` to conference organizers, and one filter covers every sender in that group, including ones you have not met yet. Some sign-up forms reject the plus sign, so keep a fallback.

Remember where this mail goes. Account confirmation links, renewal notices and failed payments will all be waiting under the label. For anything with a date on it, such as tickets, label without archiving.

### 12. People outside your company

```text
from:(-@example.com) to:you@example.com -unsubscribe
```

**Actions:** Apply the label `external`.

Put your company's domain in the first part. It matches every sender outside that domain, an idea from Google's list of work filters. We added the other two terms so that the label lands on mail addressed to you and skips most bulk mail.

A colleague who needs an answer can find you in chat. A customer or a job candidate may have no other way to reach you, and the label makes their messages easy to spot. If you work alone, skip this one, because nearly all your mail comes from outside.

## How to write your own filter

Do a version of Hanselman's count on your own inbox. Take the last 50 messages and set aside the ones that a person wrote to you. In what is left, find a sender or phrase that appears three or more times, and build your next filter around it:

- **Start from a message.** Select it, click **More**, then **Filter messages like these**. Carry on from step 3 of the [setup steps](#how-to-add-any-of-these-gmail-filters).
- **Prefer senders to words.** `from:` is precise. A word can turn up anywhere.
- **Group alternatives.** `OR` must be in capitals, and parentheses keep it contained.
- **Subtract exceptions.** A minus sign excludes: `subject:report -from:manager@example.com`.
- **Reuse one label.** Several filters can feed `read-later`. Six labels are easier to check than twenty. [Gmail labels](/blog/gmail-labels/) explains how to choose them.

Filters use the same [operators as Gmail search](https://support.google.com/mail/answer/7190?hl=en), so the full list of [Gmail search operators](/blog/gmail-search-operators/) doubles as a filter reference.

## Where Gmail filters fall short

**They match text, not meaning.** A filter cannot tell a routine alert from the one that says the site is down, unless you predicted the difference in wording. Cold sales email is harder still. Each one comes from a new address, and the phrases it uses, such as "quick call" and "following up", are in your customers' mail too. If you cannot describe a kind of mail by its sender, recipient or subject line, see [which jobs suit a rule and which need AI](/blog/ai-email-workflow-automation/).

**Replies can slip through.** Google notes that a reply to a filtered message is [only filtered if it meets the same criteria](https://support.google.com/mail/answer/6579?hl=en). A conversation can start in a label and continue in your inbox.

**They need maintenance.** Senders change addresses. Every three months, open **Settings** > **See all settings** > **Filters and Blocked Addresses** and run each filter's query as a search with `newer_than:3m` on the end. If none of the results fit any more, that filter has stopped catching mail and can go.

The more filters you have, the more of this there is. Jeremy Nagel, the founder of BearlyMail, learned that with money instead of email. He once ran a set of bank accounts with automated transfers between them:

> "At one point, I had to go into a branch and fill out 38 paper forms to set up all the accounts I wanted. The banker thought I was crazy. I eventually stopped using the accounts because it was too fiddly to get the automated transfers to work. If I forgot to transfer money to the clearing account, all the transfers stopped and I had to manually restart them one at a time."
>
> Jeremy Nagel, Founder of BearlyMail

With filters, the person who has to notice and restart things is you. If you have to open one to find out what it does, delete it.

**They hide mail quietly.** Any filter that skips the inbox needs a time when you look at its label. If you know you will not look, label without archiving.

> Recipe 12 can mark a stranger's email. It can't tell you which stranger to answer first. BearlyMail gives you an order to work in, with the most pressing email on top. [Try BearlyMail free](/login)

## Set up your first three today

1. Take the three recipes for your job from [the list near the top](#all-12-gmail-filters-at-a-glance). Give recipe 9 no more than five addresses.
2. Paste each query into search, put in the real addresses, read a page of results, then save the filter.
3. Add a 15-minute appointment to your calendar for a week from now. When it comes, open each new label and search `in:archive newer_than:7d`. If something important is hiding there, tighten the query.

Once those three behave, [how to organize Gmail](/blog/how-to-organize-gmail/) shows where filters fit alongside labels and the inbox layout. More guides are in the [Gmail category](/blog/category/gmail/).

## How BearlyMail sorts the mail no filter can describe

Two emails arrive on a Wednesday from addresses you have never seen. Both ask for "a quick call". One is selling payroll software. The other is from a customer's new finance director, who can't open your invoice and pays suppliers on Friday. No query will tell them apart.

BearlyMail, our own product, is an email client that runs in your browser on top of the mailbox you have: Gmail or Google Workspace, Microsoft 365 or Zoho Mail. It gives each email a priority score, based on how urgent it is and how closely it relates to the goals and projects you have described under Settings, Guide Our AI. The finance director should land near the top of your list and the payroll pitch well below. If they don't, click the badge with the score, look at the factors behind it and correct them. It learns from that.

Your filters stay in Gmail, and you can't edit them from BearlyMail. We would divide the work like this.

**Leave with Gmail:**

- RSVPs, calendar changes and the Spam rule (recipes 7, 8 and 10), which depend on an exact string or on something only Gmail can do.
- Any job that has to go the same way every time. You can read a query and know what it will catch, while a score is a judgment.

**Give to BearlyMail:**

- **Receipts, newsletters and tool alerts (1, 2 and 4).** New email is grouped by category, with the first categories suggested from your own recent mail, so there is no list of senders to maintain. Archive All clears a category. If you keep doing that without opening anything, BearlyMail offers to do it for you.
- **Key people (9).** List them as VIP contacts and their email scores higher. So does an angry email from somebody who is on nobody's list.
- **The timing.** A filter has no say in when you see an email. BearlyMail holds whatever isn't urgent for two to four deliveries a day, at times you pick, and lets the urgent ones through within minutes.

Two cautions. A score can be wrong, so look behind "Show all emails" once a day, as you would open a label. And BearlyMail has no alerts, so an outage still needs its own alarm.

You can run the two side by side for 7 days without a card. The Starter plan is $5 a month after that, for up to 3,000 AI-processed emails.

[Try BearlyMail free](/login)

## Sources

- Hanselman, S. [One Email Rule - Have a separate Inbox and an Inbox CC](https://www.hanselman.com/blog/one-email-rule-have-a-separate-inbox-and-an-inbox-cc-to-reduce-email-stress-guaranteed). Scott Hanselman's Blog.
- Google (2026). [Create rules to filter your emails](https://support.google.com/mail/answer/6579?hl=en). Gmail Help.
- Google (2026). [Use Gmail with a screen reader](https://support.google.com/mail/answer/90559?hl=en) (lists the filter fields and actions). Gmail Help.
- Google (2026). [Refine searches in Gmail](https://support.google.com/mail/answer/7190?hl=en). Gmail Help.
- Google (2026). [Delete messages in Gmail](https://support.google.com/mail/answer/7401?hl=en). Gmail Help.
- Google (2026). [Report spam in Gmail](https://support.google.com/mail/answer/1366858?hl=en). Gmail Help.
- Google (2026). [Advanced Gmail filters for work or school](https://support.google.com/a/users/answer/9300019?hl=en). Google Workspace Learning Center.
- Google (2026). [Tips to optimize your Gmail inbox](https://support.google.com/a/users/answer/9282734?hl=en). Google Workspace Learning Center.
- Google (2026). [Filter & organize Calendar notifications in Gmail](https://support.google.com/calendar/answer/17366804?hl=en). Google Calendar Help.
- Google (2026). [Organize your emails into categories](https://support.google.com/mail/answer/3094499?hl=en). Gmail Help.
- GitHub (2026). [Email notification headers](https://docs.github.com/en/subscriptions-and-notifications/reference/email-notification-headers). GitHub Docs.
