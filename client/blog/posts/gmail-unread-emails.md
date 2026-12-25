---
title: "How to Find, Filter and Clear Unread Emails in Gmail"
description: "Filter unread emails in Gmail with one search, keep them on top on any device, and mark thousands as read without burying a client or an invoice."
date: 2026-12-25
category: gmail
keyword: filter unread emails in gmail
keywords: [can you filter unread emails in gmail, mark all as read gmail, unread first gmail, find unread emails gmail]
imageAlt: "An ornate old metal mail slot marked \"Letters\" in a weathered wooden door"
takeaways:
  - "Type `is:unread` in the Gmail search box to see every unread email, then add terms such as `from:` or `older_than:` to narrow it."
  - "Set the inbox type to **Unread first** if you want unread mail to stay on top permanently. It works on the web and in the apps."
  - "On a computer, the select-all link lets you mark every matching conversation as read. Look down the first page before you click it, because a live thread can match too."
  - "The count is not the number of people waiting. One blogger came back from a week away to 728 emails, and eight had been sent to him. Find your eight before you clear the rest."
  - "Unread is a weak to-do marker, because opening a message removes it. Use a star instead."
faq:
  - q: "Can you filter unread emails in Gmail?"
    a: "Yes. Type is:unread in the search box and press Enter to list every unread message. Combine it with other operators to narrow the list, for example is:unread to:me or is:unread from:amy@example.com. If you want the view all the time, change your inbox type to Unread first in Settings, on a computer or in the app."
  - q: "How do I mark all emails as read in Gmail?"
    a: "On a computer, search is:unread and check the box above the list. A link then appears that extends the selection from this page to every match. Click it, then click Mark as read. Without that link, you only change the conversations on the page. In the app, use Select all and then Mark as read, repeating as you scroll."
  - q: "How do I keep unread emails at the top in Gmail?"
    a: "Choose the Unread first inbox type. On a computer, click Settings and select Unread first under Inbox type. In the Android or iPhone app, tap Menu, Settings, then Inbox type. Gmail splits your inbox into an Unread section on top and an Everything else section below it, and messages move down once they are read."
  - q: "Why does Gmail show unread emails I cannot find?"
    a: "They may be outside the part of the inbox you are looking at. Unread mail can sit in another category tab, under a label, or in the archive. Search is:unread to list it wherever it is, or in:archive is:unread for archived messages only. To include Spam and Trash as well, use in:anywhere is:unread."
  - q: "Does marking emails as read delete them?"
    a: "No. Marking a message as read only changes its status. It stays exactly where it was, in your inbox, category or label, and you can still find it with search. If you also want it out of the inbox, archive it. If you want it gone, delete it, which moves it to Trash for up to 30 days."
---

To filter unread emails in Gmail, type `is:unread` in the search box and press Enter. To keep them at the top all the time, set your inbox type to **Unread first** in Settings, on a computer or in the app. To clear them in bulk, run the same search on a computer, select every matching conversation, and click **Mark as read**.

If you came here because something important may be buried, start with `is:unread to:me -unsubscribe newer_than:30d`. It lists a month of unopened mail addressed to you and leaves out most newsletters and marketing. The steps for each device are below, with more searches and a safe order for clearing a large backlog.

## How many of these are for you?

728 emails. That was the count when Scott Hanselman got back from a week away. Just eight of them had been sent to him.

Hanselman is a speaker and blogger who works at Microsoft, and his advice about email comes down to one rule. Only mail with you on the To line stays in the inbox. Everything you were copied on goes to a folder called Inbox - CC. The first gets his attention several times a day, the second every couple of days. Of the copies he says: "They aren't Take Action Now emails" ([his post](https://www.hanselman.com/blog/one-email-rule-have-a-separate-inbox-and-an-inbox-cc-to-reduce-email-stress-guaranteed)).

Not every week away will split like that one, as he says himself. One of his readers also found a hole in the rule: when your boss copies you, you want to see it, whichever line you are on. Hanselman agreed.

Your unread count has the same flaw as his 728. It tells you how much mail arrived, and nothing about how many people are waiting for you. So whatever the number in front of you is, look for your eight first and worry about the number second.

## How to filter unread emails in Gmail with search

`is:unread` is one of Gmail's [official search operators](https://support.google.com/mail/answer/7190?hl=en). On its own it returns everything unread. Add a second term and it becomes useful.

| What you want to see | Type this |
| --- | --- |
| Every unread email | `is:unread` |
| Only what is unread in your inbox | `is:unread in:inbox` |
| Unread mail addressed to you | `is:unread to:me` |
| Unread mail from one person | `is:unread from:amy@example.com` |
| Unread mail from one client company | `is:unread from:example.com` |
| Unread mail from outside your own company | `is:unread from:(-@example.com)` |
| Unread mail sent to a team list | `is:unread list:team@example.com` |
| Unread notifications from one tool | `is:unread from:notifications@github.com` |
| Unread mail under one label | `is:unread label:clients` |
| Unread mail in the Primary category | `is:unread category:primary` |
| Anything unread that came in the last seven days | `is:unread newer_than:7d` |
| Unread mail more than a year old | `is:unread older_than:1y` |
| Unread mail you have archived | `is:unread in:archive` |
| Unread mail anywhere, with Spam and Trash | `is:unread in:anywhere` |

Swap `example.com` for the client's domain, or for your own in the outside-the-company search, which uses [Google's pattern for external mail](https://support.google.com/a/users/answer/9300019?hl=en).

`is:unread to:me` is the closest thing in that table to Hanselman's rule. If you want your copies kept apart for good, our list of [Gmail filters](/blog/best-gmail-filters/) has one for mail where you are only copied.

You can stack as many terms as you like. For Monday morning, try `is:unread to:me -unsubscribe newer_than:7d`. The minus sign drops any message containing the word "unsubscribe", which clears out most bulk mail along with the odd newsletter a colleague forwarded. The `category:` searches need Gmail's category tabs (Primary, Promotions and so on). If your work inbox does not have them, leave those searches out.

One quirk to expect: Gmail matches individual messages, then shows you the whole conversation. A thread can appear in your results because one message in it is unread, even if you have read every other message.

The full operator list, with the rules for combining terms, is in [Gmail search operators](/blog/gmail-search-operators/).

### Can you make a Gmail filter for unread mail?

A Gmail *filter* is a different tool. It acts on messages as they arrive, and at that moment all of your new mail is unread, so unread status tells a filter nothing. If you want a view of unread mail, use the search above or the inbox layout below. If you want fewer unread emails turning up in the first place, build filters around the sender or subject.

## How to show unread emails first in Gmail

Gmail has an inbox layout for this. It [splits the inbox in two](https://support.google.com/mail/answer/18522?hl=en&co=GENIE.Platform%3DDesktop): an "Unread" section on top and "Everything else" below.

**On a computer:**

1. Open Gmail.
2. Click **Settings**.
3. Under "Inbox type", select **Unread first**.

**In the Android, iPhone or iPad app:**

1. Open the Gmail app and tap **Menu** (top left), then **Settings**.
2. Under "Inbox", tap **Inbox type**.
3. Choose **Unread first**.

There is a trade-off. Unread first replaces the Default layout, so you give up the Primary, Social and Promotions tabs, and a new vendor promotion sits in the same section as a note from your manager. It suits people who get a modest amount of mail and open most of it. If your unread pile is mostly marketing, stay on the Default tabs and use the search instead.

On a computer you can also build your own unread panel. [Gmail multiple inboxes](/blog/gmail-multiple-inboxes/) lets you add a section with a search of your choice, such as `is:unread is:important`, beside your inbox. That layout replaces the tabs too.

## How to mark all emails as read in Gmail

Marking as read changes nothing except the status. The messages stay where they are.

### On a computer

1. In the search box, type `is:unread` and press Enter. Add a term if you only want part of the pile, such as `from:notifications@github.com` or `category:promotions`.
2. Look down the results. If nothing matches, [Gmail shows related emails instead](https://support.google.com/mail/answer/6593?hl=en), and you do not want to act on those.
3. Check the box above the first message. Every conversation on the page is now selected.
4. Click the link that appears above the list to select every match as well. Google documents this link in its steps for [deleting in bulk](https://support.google.com/mail/answer/7401?hl=en), and it is the step people miss.
5. Click [**Mark as read**](https://support.google.com/mail/answer/12516?hl=en&co=GENIE.Platform%3DDesktop) at the top.

If you skip step 4, you clear one page and the count barely moves.

With keyboard shortcuts switched on, `*` then `u` selects the unread conversations on the page and `Shift + i` marks them as read. See [Gmail keyboard shortcuts](/blog/gmail-keyboard-shortcuts/) for how to turn them on.

### On Android and iPhone

The steps are the same in both apps ([Android](https://support.google.com/mail/answer/12516?hl=en&co=GENIE.Platform%3DAndroid), [iPhone and iPad](https://support.google.com/mail/answer/12516?hl=en&co=GENIE.Platform%3DiOS)):

1. Tap the sender's profile image to the left of any message.
2. At the top left, tap the box next to **Select all**.
3. To include more messages, scroll down and tap the **Select all** box again.
4. At the top right, tap **Mark as read**.

Because you have to scroll and select again, the app is fine for a few dozen messages and tedious for a few thousand. Do big clear-outs on a computer.

### One at a time, with a swipe

You can also make a swipe toggle read status. In the app, go to **Menu** > **Settings** > **Inbox customizations** > **Mail swipe actions**, pick the right or left swipe, and choose **Mark as read/unread**. An iPhone or iPad also needs a tap on **Done**.

## Clear thousands of unread emails without losing one that matters

Marking thousands of emails as read takes a handful of clicks. The worry is the one message in there you needed. This order deals with that first.

1. **Check the recent mail from people.** Search `is:unread to:me -unsubscribe newer_than:30d`. If you have tabs, `is:unread category:primary newer_than:30d` does a similar job. Skim senders and subjects only. Star anything that still needs you. These are your eight, or your eighty if it has been a while.
2. **Check your key people.** Search `is:unread from:` followed by the address of your manager, your biggest client, your accountant. Do this for the five or so people whose mail you would hate to miss. It closes the hole that Hanselman's reader found, because it catches your manager's emails even when you were only copied.
3. **Check for things with a date on them.** Try `is:unread subject:(invoice OR contract OR renewal OR deadline)`, and swap in the words your job runs on.
4. **Clear the obvious bulk.** Search `is:unread category:promotions`, select every match and mark as read. Repeat with `category:social`, and with `category:forums` unless it holds a team or client list you need to follow. Leave `category:updates` out, because [Google files statements and reminders there](https://support.google.com/mail/answer/3094499?hl=en&co=GENIE.Platform%3DDesktop). If you have no tabs, take your three noisiest tools instead, one search each, such as `is:unread from:notifications@github.com older_than:7d`.
5. **Clear by age.** Search `is:unread older_than:1m`. Read the first page before you select every match, because an old thread with a new reply can show up here too, and the reply would be marked as read with it. Star the live ones, then mark the lot as read.
6. **Go through what is left by hand.** It is one month of mail with the bulk already gone.

If a month feels too recent for step 5, use `older_than:6m` first and work down.

Say you have 6,000 unread emails. Steps 1 to 3 need the most attention, and a quarter of an hour is a sensible limit for them. Steps 4 and 5 are mostly search, select, click.

### If it is one week of mail and not three years

After a week away the order is the same, but step 5 has nothing to do, because nothing is a month old yet.

Picture coming back to 640. Step 1 turns up nine emails that were sent to you and need something. Step 2 adds three from your manager, who only copied you. Step 3 finds a contract renewal with Friday's date on it. Step 4 clears 380 promotions and social alerts. You have starred 13 emails and there are 247 left, most of them notifications and threads you were copied on. Answer the 13 before lunch. You can skim the 247 by subject afterward, and nobody who wrote to you will be waiting while you do. For the rest of that first morning, there is a 90-minute plan in [email after vacation](/blog/email-after-vacation/).

### Keep a way back

Marking as read has one catch: afterward, no search will tell you which emails used to be unread. If you want a way back, give the selected conversations a [label](/blog/gmail-labels/) such as `was-unread` before you click **Mark as read**.

To move the old mail out of the inbox as well, open the `was-unread` label, select everything and click **Archive**. (The unread searches no longer find it.) Archiving takes whole conversations, so look for recent mail in the archive afterward with `in:archive newer_than:14d`. If a thread is still live, select it and click **Move to Inbox**. Be slower to delete, since a pile of unread mail also holds invoices and contracts you never opened. [Cleaning up a Gmail inbox](/blog/clean-up-gmail/) covers what is safe to remove. If the count keeps climbing back, [thousands of unread emails](/blog/too-many-unread-emails/) looks at why.

### If somebody asks about an email you cleared

Sooner or later someone will write "Did you see my email?" about one you marked as read without opening. Marking as read deletes nothing, so search for their name, answer the question, and leave the story of your backlog out of it:

> Sorry for the wait. Yes, Thursday works, and I've put you down for two seats. If anything else comes up before then, send it to me directly and I'll see it.

### If people copy you when they need an answer

Hanselman's fix for this is to say so in a reply. If a colleague puts a question to you in a thread where you are only copied, answer it and add a line:

> Happy to help with this. I nearly missed it, because I read mail addressed to me first and copies later. If you need something from me next time, could you put me in the To line?

It costs them nothing, and it gets them a faster answer.

## Stop using "unread" as your to-do list

You may leave a message unread, or mark it unread again, as a reminder to deal with it. Unread is a fragile marker for that. Open the message on your phone while waiting for coffee and the reminder disappears. It also mixes two different things: mail you have not looked at, and mail you have looked at and owe something.

A star keeps them apart:

- **Unread** means you have not seen it yet.
- **Starred** means you have seen it and it needs you.
- **Neither** means it is finished, so archive it.

Then `is:starred` is your task list, and `is:unread` is only ever new mail. Click the star next to a message to add one, or open the message and press `s` if you have shortcuts switched on.

Jeremy Nagel, who founded BearlyMail, doesn't keep tomorrow's list on a screen at all:

> "I jot down my schedule and to-do list for the next day in a notepad. Getting it out of my head and onto paper helps me mentally let go. Paper works better for me than digital tools: the limited space forces me to be realistic, and the prospect of having to rewrite tasks I didn't complete the next day on a fresh sheet of paper keeps me from overcommitting."
>
> Jeremy Nagel, Founder of BearlyMail

You can do both. Before you close Gmail for the day, open `is:starred` and copy tomorrow's three or four onto paper. The star keeps the email easy to find, and the small sheet keeps you honest about how much fits into a day.

> An unread count goes up whether the email matters or not. BearlyMail scores each new email instead, so you can tell a client's deadline from a webinar before you open either. [Try BearlyMail free](/login)

## A five-minute version for today

1. Find your eight. Search `is:unread to:me -unsubscribe newer_than:7d` and star the emails that need a reply.
2. Search `is:unread category:promotions`, or your noisiest tool's address if you have no tabs. Look down the first page, select every match, and mark as read.
3. Decide whether **Unread first** suits you. Try it for a week, and switch back in Settings if promotions crowd out the mail you care about.

If the promotions pile fills up again within days, stop it at the source: see [the best way to unsubscribe from emails](/blog/how-to-unsubscribe-from-emails/). More setup guides are in the [Gmail category](/blog/category/gmail/).

## How BearlyMail helps you find the eight that matter

This article has answered four questions about unread email with searches and settings. BearlyMail is our own product, an email client for the browser, and it answers the same four without a search box. It sits on top of the mailbox you have, whether that is Gmail or Google Workspace, Microsoft 365 or Zoho Mail.

**Which of these are for me?** When you open it, you see the high-priority new emails and nothing else, with a count above them. After the week described earlier it might say "13 of 640". The others wait behind "Show all emails". An email scores higher when it is urgent and when it has to do with the projects you have told BearlyMail about, so a thread you were only copied on can still be among them. Add your manager as a VIP (under Settings, Guide Our AI), and whatever she sends scores higher. If a score looks wrong, click it, see the reasons and correct it.

**How do I keep them on top?** They stay there. The list is sorted by score, and mail that isn't urgent waits for the next delivery instead of pushing in while you work. You choose two, three or four a day, say 9:00, 1:00 and 4:30. An email that scores 75 or more comes through between them.

**How do I clear the rest?** By the group. The tool notifications are together, and so are the promotions. Look down the subjects, press Archive All, and the group leaves your Gmail inbox as well. Nothing is deleted. If somebody asks "Did you see my email?", type what you remember, such as "the seats Dana asked about last week".

**How do I remember the ones I've read?** Star them. That moves them to Action, where the highest score comes first, and Gmail shows the star too, so `is:starred` finds the same emails there. For one that can wait, type "Thu 9am" into snooze.

BearlyMail won't clear years of unread mail for you. On the first day it looks at your 500 most recent emails at most, so do the clear-out above before you connect it. It won't make a sound when an important one arrives, either.

You can find out what your own count looks like without paying. The trial runs for a week and needs no card, and Starter is $5 a month if you keep it.

[Try BearlyMail free](/login)

## Sources

- Hanselman, S. [One email rule: have a separate inbox and an inbox CC](https://www.hanselman.com/blog/one-email-rule-have-a-separate-inbox-and-an-inbox-cc-to-reduce-email-stress-guaranteed). Scott Hanselman's Blog.
- Google (2026). [Refine searches in Gmail: search operators](https://support.google.com/mail/answer/7190?hl=en). Gmail Help.
- Google (2026). [Search in Gmail](https://support.google.com/mail/answer/6593?hl=en). Gmail Help.
- Google (2026). [Change your Gmail inbox layout](https://support.google.com/mail/answer/18522?hl=en&co=GENIE.Platform%3DDesktop). Gmail Help.
- Google (2026). [Organize your emails into categories](https://support.google.com/mail/answer/3094499?hl=en&co=GENIE.Platform%3DDesktop). Gmail Help.
- Google (2026). [Mark messages as read or unread: computer](https://support.google.com/mail/answer/12516?hl=en&co=GENIE.Platform%3DDesktop), [Android](https://support.google.com/mail/answer/12516?hl=en&co=GENIE.Platform%3DAndroid), [iPhone and iPad](https://support.google.com/mail/answer/12516?hl=en&co=GENIE.Platform%3DiOS). Gmail Help.
- Google (2026). [Delete messages in Gmail](https://support.google.com/mail/answer/7401?hl=en). Gmail Help.
- Google (2026). [Advanced Gmail filters for work or school](https://support.google.com/a/users/answer/9300019?hl=en). Google Workspace Learning Center.
