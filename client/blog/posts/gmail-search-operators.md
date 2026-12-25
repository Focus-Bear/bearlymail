---
title: "Gmail Search Operators: Find Any Email in Seconds"
description: "Every Gmail search operator worth knowing, with examples to copy. Find old emails by sender, date, size or attachment, and save searches as filters."
date: 2026-12-25
category: gmail
keyword: gmail search operators
keywords: [gmail search tips, gmail advanced search, search gmail by date, gmail search by sender, gmail search attachments]
imageAlt: "An open drawer packed with index cards in a wooden library card catalog"
takeaways:
  - "Start with who, then when, then what: `from:`, `older_than:` or `after:`, then a word or attachment type."
  - "A space between terms means both must match. Use `OR` in capitals or curly brackets for either."
  - "Put a minus sign in front of anything to exclude it."
  - "Add `in:anywhere` when a message seems to have vanished, because it includes Spam and Trash."
  - "Turn a search you repeat into a filter or an inbox section so you never type it again."
faq:
  - q: "How do I search Gmail by date?"
    a: "Use after: and before: with a date written as year/month/day, for example after:2026/01/01 before:2026/02/01. For a rolling period, use newer_than: or older_than: with d, m or y, such as newer_than:7d for the past week or older_than:1y for anything more than a year old. You can add a sender or a word."
  - q: "How do I search for emails from a specific person in Gmail?"
    a: "Type from: followed by the name or address, such as from:amy@example.com. For mail you sent to them, use to:amy@example.com. To see both directions at once, use curly brackets: {from:amy@example.com to:amy@example.com}. Add a word or a date if the list is still long."
  - q: "How do I find emails with attachments in Gmail?"
    a: "Use has:attachment. To narrow by type, use filename: with the extension, such as filename:pdf. To search by name, put part of the file name after it, as in filename:homework.txt. For big files, add larger:10M. For files shared through Google Drive, use has:drive, since those are links instead of attachments."
  - q: "Can I exclude words from a Gmail search?"
    a: "Yes. Put a minus sign directly before the word or operator, with no space: dinner -movie, or from:amy -has:attachment. You may still see a conversation that contains the excluded term. Gmail matches individual messages first and then shows the whole conversation they belong to."
  - q: "Can I save a search in Gmail?"
    a: "Not as a named search in the way some apps offer, but two features do the job. Create a filter from the search to label matching mail, then open that label whenever you like. Or use the search as a section in the Multiple inboxes layout, which keeps the results on screen beside your inbox."
quote: "When I have to hunt for an old email, the minute it takes is not the problem. I lose the thread of whatever I was doing. That's why the links and bits of text I send often live in snippets, so I have one less reason to go digging in the inbox."
cta:
  heading: "Find it with search, track it elsewhere"
  text: "Gmail's search is for mail you already have in mind. BearlyMail works on top of Gmail with what is coming in: each new email gets a priority score from 0 to 100 and a category learned from your mail, so you do not need a query to see what matters."
  inline: "For the things you have forgotten, BearlyMail keeps starred to-dos in an Action view sorted by priority, and threads where you are waiting on someone in Follow Up."
---

Gmail search operators are short commands, such as `from:`, `older_than:` and `has:attachment`, that you type into the search box to narrow the results. Two or three combined are usually enough to find an old email. For example, `from:amy has:attachment older_than:6m` finds files Amy sent you more than six months ago.

Below is a table of the operators worth knowing, then recipes for the searches people need most, and ways to stop retyping the ones you use every week.

## The Gmail search operators that matter

All of these come from [Google's official list](https://support.google.com/mail/answer/7190?hl=en). The names in the examples are placeholders.

### People

| Operator | Finds | Example |
| --- | --- | --- |
| `from:` | Mail from someone | `from:amy@example.com` |
| `to:` | Mail sent to someone | `to:me` |
| `cc:` / `bcc:` | Mail with someone in Cc or Bcc | `cc:john@example.com` |
| `list:` | Mail from a mailing list | `list:info@example.com` |
| `deliveredto:` | Mail delivered to one of your addresses | `deliveredto:you@example.com` |

### Dates

| Operator | Finds | Example |
| --- | --- | --- |
| `after:` / `before:` | A fixed date range | `after:2026/03/01 before:2026/04/01` |
| `newer_than:` | The recent past, in d, m or y | `newer_than:2d` |
| `older_than:` | Anything beyond an age | `older_than:1y` |

### Content

| Operator | Finds | Example |
| --- | --- | --- |
| `subject:` | Words in the subject line | `subject:dinner` |
| `" "` | An exact word or phrase | `"dinner and movie tonight"` |
| `+` | One word matched exactly | `+unicorn` |
| `AROUND` | Two words near each other | `holiday AROUND 10 vacation` |
| `has:attachment` | Any attachment | `has:attachment` |
| `filename:` | An attachment name or type | `filename:pdf` |
| `has:drive`, `has:document`, `has:spreadsheet`, `has:presentation` | Google Drive files, Docs, Sheets or Slides | `has:spreadsheet budget` |
| `larger:` / `smaller:` | Mail by size | `larger:10M` |

### Status and place

| Operator | Finds | Example |
| --- | --- | --- |
| `is:unread` / `is:read` | Mail by read status | `is:unread` |
| `is:starred` | Starred mail | `is:starred` |
| `is:important` | Mail Gmail marked important | `is:important` |
| `is:muted` | Threads you muted | `is:muted` |
| `label:` | Mail under a label | `label:receipts` |
| `has:nouserlabels` | Mail with none of your labels | `has:nouserlabels` |
| `category:` | Mail in an inbox category | `category:promotions` |
| `in:archive` | Archived mail | `in:archive payment` |
| `in:snoozed` | Snoozed mail | `in:snoozed` |
| `in:anywhere` | Everything, with Spam and Trash | `in:anywhere movie` |

The `category:` operator also accepts `reservations` and `purchases`. Those are not tabs you can add to your inbox, but the search works. `category:reservations` [finds flight, hotel and restaurant bookings](https://support.google.com/mail/answer/3094499?hl=en).

## How do you combine Gmail search operators?

Four rules cover it.

**A space means "and".** `from:amy subject:invoice` needs both to be true. You can also write `AND`.

**`OR` means either.** Write it in capitals: `from:amy OR from:david`. Curly brackets do the same job: `{from:amy from:david}`.

**A minus sign means "not".** `dinner -movie` leaves out anything mentioning a movie. It works on operators too: `has:attachment -filename:ics`.

**Parentheses group.** `subject:(dinner movie)` looks for both words in the subject.

Put them together and you can be very specific:

```text
from:(amy OR david) has:attachment -filename:ics after:2026/01/01
```

That reads: attachments from Amy or David since January 1, except calendar files.

### Why excluded emails still appear

Search for `-is:starred` and you may see a conversation with a star on it. This is expected. Gmail [finds matching messages first](https://support.google.com/mail/answer/7190?hl=en), then shows the conversation each belongs to. If one message in a thread has no star, the thread qualifies. Remember this before you select all the results and delete them.

## Searches to copy for common problems

| You want to find... | Search |
| --- | --- |
| A PDF someone sent over six months ago | `from:amy filename:pdf older_than:6m` |
| A contract, name forgotten | `has:attachment (contract OR agreement)` |
| Everything between you and one person | `{from:amy@example.com to:amy@example.com}` |
| Unread mail from the past week | `is:unread newer_than:7d` |
| Mail sent to you, not a list | `to:me -category:forums is:unread` |
| Travel bookings | `category:reservations newer_than:6m` |
| Order confirmations | `category:purchases newer_than:3m` |
| Old attachments using up space | `has:attachment larger:10M older_than:1y` |
| Something you sent | `from:me to:amy subject:proposal` |
| A message that disappeared | `in:anywhere from:amy newer_than:1m` |
| Replies you are waiting for | `label:waiting older_than:7d` |

The last one needs a `waiting` label that you apply yourself. [Gmail labels](/blog/gmail-labels/) covers that small system.

## A method for finding a stubborn email

When a search fails, the usual cause is too much detail. You remember a phrase that was never in the message. Work in this order:

1. **Who.** Start with `from:` and a first name or company domain. These are the facts you are least likely to misremember.
2. **When.** Add a generous range. If you think March, search February to April.
3. **What.** Add one word, the most unusual one. "Refund" beats "question".
4. **Loosen.** Still nothing? Remove the last term you added.
5. **Look everywhere.** Add `in:anywhere` to include Spam and Trash. Deleted mail is [gone for good after 30 days](https://support.google.com/mail/answer/7401?hl=en).
6. **Try the other direction.** Search `from:me to:amy`. Your own reply often quotes the message you need.

Also check the order of the results. Gmail can sort by **Most relevant** or [**Most recent**](https://support.google.com/mail/answer/6593?hl=en&co=GENIE.Platform%3DDesktop). If you are looking for the latest version of something, switch to most recent above the list.

<!-- quote -->

## Gmail advanced search without typing operators

If you do not want to learn syntax, click **Show search options** in the search box. [The form has fields](https://support.google.com/mail/answer/90559?hl=en) for From, To, Subject, Has the words, Doesn't have, Size and Date within, plus a "Has attachment" checkbox.

You can also search for a plain word first, then narrow the results with the chips under the search box.

The form is good for one-off searches. Operators are quicker once you know five or six, and they cover conditions the form has no field for, such as `is:important` or `has:nouserlabels`. You can also type those into "Has the words".

On some paid Google plans and in some regions, you can also [ask a question in plain language](https://support.google.com/mail/answer/16789526?hl=en&co=GENIE.Platform%3DDesktop) and get an AI Overview. Typing an operator such as `from:` turns that off for the search and gives you the normal list.

## How to save a Gmail search

If you run the same search every week, stop typing it.

**Turn it into a filter.** Run the search, click **Show search options**, then **Create filter**. Choose **Apply the label**, and tick **Also apply filter to matching conversations** to include existing mail. Your saved search is now a label in the sidebar. This suits conditions that never change, such as a sender or a file type. Avoid it for relative dates and statuses like `is:unread`, since a filter is meant to act on mail as it arrives, not to keep checking it. There are ready-made examples in [12 Gmail filters](/blog/best-gmail-filters/).

**Make it an inbox section.** The Multiple inboxes layout shows search results beside your inbox. It handles changing conditions well, so `is:unread is:important` or `label:waiting older_than:7d` stay current. Setup is in [Gmail multiple inboxes](/blog/gmail-multiple-inboxes/).

**Bookmark the page.** Run a search in your browser and bookmark it like any other page. Open the bookmark once to check that it returns you to the results.

## Is search better than filing?

For finding old email, search holds up well. A study of 345 people at IBM, covering more than 85,000 attempts to find messages again, reported that [complex folders did not improve success](https://research.ibm.com/publications/am-i-wasting-my-time-organizing-email-a-study-of-email-refinding). Search and threading supported more effective finding.

The same study found that scrolling was the most common method of all. Many of us hunt by eye out of habit. If you catch yourself on page four of the inbox, that is the moment to type `from:`.

Two limits apply. The study looked at one email program at one company. And search needs you to remember something: a name, a rough date, a word. If you deal with many near-identical messages, such as invoices from dozens of suppliers, a label filled by a filter is still worth having.

Search also will not tell you what you have forgotten to do. For that you need a list, a label or a reminder.

<!-- cta -->

## Five to learn first

Use these for a week before you bother with the rest:

1. `from:`
2. `newer_than:` and `older_than:`
3. `has:attachment`
4. `is:unread`
5. The minus sign

With [shortcuts on](https://support.google.com/mail/answer/6594?hl=en), press `/` to jump to the search box. Try one now: `is:unread older_than:1m` shows the unread mail you have already lived without for a month. The guide to [cleaning up your Gmail inbox](/blog/clean-up-gmail/) explains how to clear it in one go, and the rest of the series is in the [Gmail category](/blog/category/gmail/).

## Sources

- Google (2026). [Refine searches in Gmail](https://support.google.com/mail/answer/7190?hl=en). Gmail Help.
- Google (2026). [Search in Gmail](https://support.google.com/mail/answer/6593?hl=en&co=GENIE.Platform%3DDesktop). Gmail Help.
- Google (2026). [Organize your emails into categories](https://support.google.com/mail/answer/3094499?hl=en). Gmail Help.
- Google (2026). [Delete messages in Gmail](https://support.google.com/mail/answer/7401?hl=en). Gmail Help.
- Google (2026). [Use Gmail with a screen reader](https://support.google.com/mail/answer/90559?hl=en) (lists the advanced search fields and filter actions). Gmail Help.
- Google (2026). [Get an AI Overview in Gmail search](https://support.google.com/mail/answer/16789526?hl=en&co=GENIE.Platform%3DDesktop). Gmail Help.
- Google (2026). [Keyboard shortcuts for Gmail](https://support.google.com/mail/answer/6594?hl=en). Gmail Help.
- Whittaker, S., Matthews, T., Cerruti, J., Badenes, H., & Tang, J. (2011). [Am I wasting my time organizing email? A study of email refinding](https://research.ibm.com/publications/am-i-wasting-my-time-organizing-email-a-study-of-email-refinding). Proceedings of CHI 2011.
