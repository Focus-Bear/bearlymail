---
title: "How to Track Emails You're Waiting on a Reply For"
description: "Sent a request and waiting for a reply? Email won't track it by default. Build a waiting-for list in Gmail or Outlook with labels, bcc, snooze or flags."
date: 2026-12-25
category: replies-and-follow-ups
keyword: waiting for reply email
keywords: [track email replies, email follow up reminder, waiting for label gmail, outlook flag for follow up]
imageAlt: "Three empty metal mesh inbox trays stacked on a dark wooden surface"
takeaways:
  - "Pick one place for everything you are waiting on. A single Waiting label, flag list or note beats several clever ones."
  - "Capture the item as you press send, and record three things: who, what and the date you will check."
  - "In Gmail, a bcc to a plus address plus one filter can label the message without any extra clicks."
  - "Nudges and similar features are a safety net. They choose what to show you, so do not rely on them for anything that matters."
  - "Review the list once or twice a week, or it turns into another pile."
faq:
  - q: "Can Gmail show me emails that haven't been replied to?"
    a: "Gmail's official list of search operators has none for unanswered mail. The closest built-in feature is Nudges, which can suggest sent emails that may need a follow-up. For a complete list, label each message as you send it and search for that label, for example with label:waiting older_than:3d."
  - q: "How do I flag a sent email for follow-up in Outlook?"
    a: "In classic Outlook, while you are writing, go to the Message tab, find the Tags group and select Follow Up, then choose a date such as Tomorrow or Next Week. In new Outlook and on the web, select the message, choose Flag, set when you want to be reminded, and view everything with Filter, then Flagged."
  - q: "What should a waiting-for list include?"
    a: "Three details per item: the person, what you need from them, and the date you will check. The date matters most, because it lets you ignore the item until then. Limit the list to requests where silence would cause a problem, and leave out emails where a reply would only be nice to have."
  - q: "Do I need a separate app to track email replies?"
    a: "Usually not. A label or flag plus a weekly check covers most people. An add-on helps if you send many requests a day and want a reminder that fires only when nobody has replied. Boomerang and SaneBox both offer that on top of an existing mailbox."
  - q: "Should I use read receipts or tracking pixels instead?"
    a: "They answer a different question. Knowing that somebody opened a message does not tell you whether they will act on it, and some recipients dislike being tracked. A date on your own list gives you what you need, which is a prompt to follow up when no answer has arrived."
quote: "When I send someone a request, I snooze it so it comes back if they haven't replied. That way I don't have to remember it, or keep score. It turns up, I ask again, and nobody needs to feel bad about it."
cta:
  heading: "A waiting-for list you don't have to label"
  text: "BearlyMail keeps three views: Triage for new mail, Action for your starred to-dos, and Follow Up for threads where you are waiting on someone. Your weekly check starts with the list already there."
  inline: "All four methods rely on you doing something at the moment you press send. If that is the step you miss, BearlyMail gathers the threads where you are waiting on someone without a label or a flag."
---

A "waiting for reply" email is easy to lose: it sits in Sent, out of sight, and nothing dependable tells you that no answer came. The fix is a waiting-for list. Mark each important request as you send it (with a label, a flag or a snooze), give it a check date, and look at the list once or twice a week.

You can set that up in about five minutes with the tools you already have. Start with Method 1 in Gmail or Method 4 in Outlook. The other two are for people who send a lot of requests or want a dated reminder.

## What to track, and what to ignore

Track an email only if silence would cause a problem. That usually means approvals, information you need for your own work, money, bookings and promises other people have made to you.

Leave out the rest. If you track every message that could get an answer, the list grows until you stop reading it.

For each item, record three things:

- **Who** you are waiting on.
- **What** you need from them, in a few words.
- **When** you will check.

"Waiting: Priya, March figures, check Wed" is enough. If you are unsure which date to pick, use the table in [how long to wait before following up](/blog/how-long-to-wait-before-following-up/).

There is a reasonable case that the date helps you let go of the item too. In [lab experiments by Masicampo and Baumeister](https://pubmed.ncbi.nlm.nih.gov/21688924/), unfinished goals intruded on people's thoughts during other tasks, and making a specific plan for them removed the effect. Those were students doing lab tasks, not people waiting on email, so treat it as a hint.

## Method 1: a Waiting label or category

This is the simplest version and the one to start with.

**In Gmail on a computer:**

1. In the left sidebar, next to "Labels", click **Create new label** and name it `waiting`.
2. When you write an email you need an answer to, open **More options** at the bottom right of the compose window and choose **Label**.
3. To see the list, click the label, or search `label:waiting older_than:3d` to show only the messages that are more than three days old.
4. When the answer arrives, remove the label.

Gmail's own Learning Center suggests something similar: labels for action, follow-up and later, each shown as its own [inbox section](https://support.google.com/a/users/answer/9282734?hl=en). If you like seeing the list next to your inbox, [Gmail multiple inboxes](/blog/gmail-multiple-inboxes/) explains how to build that.

**In Outlook:** create a [color category](https://support.microsoft.com/en-us/outlook/mail/create-and-assign-color-categories-in-outlook) called Waiting and assign it to the sent message (right-click, then **Categorize**). Categories do not work with IMAP accounts.

The weak point is step 2. You have to remember to label the email at the moment you are most ready to move on.

## Method 2: the bcc trick

The bcc trick moves the work into the address line. You bcc yourself at a special address, and a filter does the labeling.

Gmail ignores a plus sign and any word after it in your address, so mail to `yourname+waiting@gmail.com` still reaches you. Google describes this as [creating variations of your email address](https://support.google.com/a/users/answer/9282734?hl=en).

To set it up:

1. Create the `waiting` label if you have not already.
2. In the search box, click **Show search options**. In the **To** field, enter your plus address.
3. Click **Create filter**.
4. Tick **Apply the label** and choose `waiting`. Tick **Skip the Inbox (Archive it)** if you do not want the copy in your inbox.
5. Click **Create filter** again.
6. Send one test message with the plus address in bcc. Check that it picks up the label.

Do not skip the test. Google's help pages show this filter for mail addressed to you in the To field and do not cover bcc copies. If the label does not appear, put the plus address in cc for internal mail, or edit the filter to use the search operator `deliveredto:` with the plus address.

Use bcc with care on shared threads: some people are uneasy about hidden recipients, even when the hidden recipient is you.

If you use Outlook, a flag (Method 4) does the same job with less setup.

## Method 3: snooze the thread

Snoozing works well for one-off items with a clear date. The conversation leaves your inbox and comes back at the time you choose, so your inbox becomes the reminder.

- **Gmail:** hover over the email, click **Snooze**, and pick a day and time. Snoozed mail is listed under **Snoozed** in the menu, or search `in:snoozed`. ([Gmail Help](https://support.google.com/mail/answer/7622010?hl=en))
- **New Outlook and Outlook on the web:** right-click the message and choose **Snooze**. Microsoft's [comparison table](https://support.microsoft.com/en-us/outlook/getstarted/feature-comparison-between-new-outlook-and-classic-outlook) says classic Outlook does not support it.

Snooze has two drawbacks for this job. It returns on the date whether or not you got your answer, so expect a few false alarms. It also mixes things you are waiting on with things you postponed. If you snooze a lot, combine it with the label so you can tell them apart.

## Method 4: flags in Outlook

Flags fit this job well. Microsoft describes flags as a way to track messages you need to follow up on, including [responses to messages you send](https://support.microsoft.com/en-us/outlook/flag-email-messages-for-follow-up).

1. **Classic Outlook:** while writing, go to **Message**, then the **Tags** group, then **Follow Up**, and choose Today, Tomorrow, This Week, Next Week or Custom.
2. **New Outlook and web:** select the message, choose **Flag**, and set when you want to be reminded. View the list with **Filter**, then **Flagged**.
3. If your mailbox is hosted by Microsoft, flagged messages can also appear in Microsoft To Do under [Flagged email](https://support.microsoft.com/en-us/todo/using-microsoft-to-do-with-flagged-email-from-outlook), where you can rename the task and set a due date. Only flags from your primary mailbox sync.

If you already flag incoming mail as to-dos, the two kinds will blur together. Rename the To Do task so it starts with "Waiting:", or use a category for one of them.

<!-- cta -->

## Which method should you use?

| Method | Effort per email | Reminds you on a date | Works best for |
| --- | --- | --- | --- |
| Waiting label or category | Two or three clicks | No, you review it | A steady list you check weekly |
| Bcc to a plus address (Gmail) | Type one address | No, you review it | People who send many requests |
| Snooze | Two clicks | Yes | One-off items with a clear date |
| Outlook flag | Two clicks | Yes | Outlook users who like To Do |
| Note or spreadsheet | Highest | Only if you add one | Waiting on calls and chats as well as email |

A plain note deserves more credit than it gets. If half your requests happen in meetings or chat, an email-only list will always be incomplete.

## Tools that notice when no reply came

Labels and snoozes do not know whether you got an answer. Some tools do.

- **Gmail Nudges** can suggest sent emails that may need a follow-up at the top of your inbox. Turn it on under **Settings**, **See all settings**, **General**, next to [Nudges](https://support.google.com/mail/answer/6585?hl=en&co=GENIE.Platform%3DDesktop). Gmail decides what to show, so treat it as a backstop.
- **Boomerang** adds response tracking and reminders if nobody replies, for Gmail and Outlook. Its [free plan](https://www.boomeranggmail.com/subscriptions.html) includes 10 message credits a month at the time of writing (December 2026).
- **SaneBox** works on top of most providers and offers [reminders](https://www.sanebox.com/) when someone has not replied by a set time.
- **BearlyMail** has a Follow Up view that lists threads where you are waiting on someone. New replies on threads you have starred come through immediately, even while other mail is held for the next batch.

An add-on needs access to your mailbox, so check what it can read before you connect it. For reminder features in more detail, see [email follow-up reminders](/blog/email-follow-up-reminders/).

## The weekly check that makes it work

A list nobody reads is a second Sent folder. Put ten minutes in your calendar, twice a week if your work moves fast.

1. Open the Waiting list, oldest first.
2. Clear anything that has been answered.
3. For each overdue item, choose: follow up now, set a new date, ask someone else, or drop it.
4. Send the follow-ups in one go.

Most of those messages can be three lines long:

> Hi Marcus, could you send the signed agreement by Thursday? The room is only held until then. A scan or a phone photo is fine.

There are more [follow-up examples](/blog/follow-up-email-after-no-response/) if you get stuck on wording.

<!-- quote -->

## Set it up now

Open your Sent folder and scroll back two weeks. Find the three requests you still need an answer to. Label or flag each one, give it a check date, and book the first ten-minute review. You can add the bcc filter later if the labeling step turns out to be the part you forget. Related guides are in [replies and follow-ups](/blog/category/replies-and-follow-ups/).

## Sources

- Masicampo, E. J., & Baumeister, R. F. (2011). [Consider it done! Plan making can eliminate the cognitive effects of unfulfilled goals](https://pubmed.ncbi.nlm.nih.gov/21688924/). Journal of Personality and Social Psychology, 101(4).
- Google (2026). [Gmail productivity tips, including labels, inbox sections and address variations](https://support.google.com/a/users/answer/9282734?hl=en). Google Workspace Learning Center.
- Google (2026). [Search operators you can use with Gmail](https://support.google.com/mail/answer/7190?hl=en). Gmail Help.
- Google (2026). [Create labels to organize Gmail](https://support.google.com/mail/answer/118708?hl=en). Gmail Help.
- Google (2026). [Snooze emails](https://support.google.com/mail/answer/7622010?hl=en). Gmail Help.
- Google (2026). [Nudges and other Gmail settings](https://support.google.com/mail/answer/6585?hl=en&co=GENIE.Platform%3DDesktop). Gmail Help.
- Microsoft (2026). [Flag email messages for follow up](https://support.microsoft.com/en-us/outlook/flag-email-messages-for-follow-up). Microsoft Support.
- Microsoft (2026). [Create and assign color categories in Outlook](https://support.microsoft.com/en-us/outlook/mail/create-and-assign-color-categories-in-outlook). Microsoft Support.
- Microsoft (2026). [Using Microsoft To Do with flagged email from Outlook](https://support.microsoft.com/en-us/todo/using-microsoft-to-do-with-flagged-email-from-outlook). Microsoft Support.
- Microsoft (2026). [Feature comparison between new Outlook and classic Outlook](https://support.microsoft.com/en-us/outlook/getstarted/feature-comparison-between-new-outlook-and-classic-outlook). Microsoft Support.
- Boomerang (2026). [Subscription plans](https://www.boomeranggmail.com/subscriptions.html).
- SaneBox (2026). [SaneBox](https://www.sanebox.com/).
