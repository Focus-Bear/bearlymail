---
title: "Gmail Search Operators: Find Any Email in Seconds"
description: "Every Gmail search operator worth knowing, plus searches to copy for contracts, approvals, receipts and client threads, and ways to save the ones you repeat."
date: 2026-12-25
category: gmail
keyword: gmail search operators
keywords: [gmail search tips, gmail advanced search, search gmail by date, gmail search by sender, gmail search attachments]
imageAlt: "An open drawer packed with index cards in a wooden library card catalog"
takeaways:
  - "Search by who, then when, then what: `from:`, then `older_than:` or `after:`, then a word or attachment type."
  - "A space means both terms must match, `OR` in capitals means either, and a minus sign excludes."
  - "Add `in:anywhere` when a message seems to have vanished, because it includes Spam and Trash."
  - "Read the results before you delete them in bulk. Gmail returns whole conversations, and it can show related mail when nothing matches."
  - "Turn a search you repeat into a filter or an inbox section so you never type it again."
faq:
  - q: "How do I search Gmail by date?"
    a: "Use after: and before: with a date written as year/month/day, for example after:2026/01/01 before:2026/02/01. For a rolling period, use newer_than: or older_than: with d, m or y, such as newer_than:7d for the past week or older_than:1y for anything more than a year old. You can add a sender or a word."
  - q: "How do I search for emails from a specific person in Gmail?"
    a: "Type from: followed by the name or address, such as from:amy@example.com. For mail you sent to them, use to:amy@example.com. To see both directions at once, use curly brackets: {from:amy@example.com to:amy@example.com}. Add a word or a date if the list is still long."
  - q: "How do I find emails with attachments in Gmail?"
    a: "Use has:attachment. To narrow by type, use filename: with the extension, such as filename:pdf. To search by name, put the file name after it, as in filename:proposal.pdf. For big files, add larger:10M. For files shared through Google Drive, use has:drive, since those are links instead of attachments."
  - q: "Can I exclude words from a Gmail search?"
    a: "Yes. Put a minus sign directly before the word or operator, with no space: renewal -newsletter, or from:amy -has:attachment. You may still see a conversation that contains the excluded term. Gmail matches individual messages first and then shows the whole conversation they belong to."
  - q: "Can I save a search in Gmail?"
    a: "Not as a named search in the way some apps offer, but two features do the job. Create a filter from the search to label matching mail, then open that label whenever you like. Or use the search as a section in the Multiple inboxes layout, which keeps the results on screen beside your inbox."
quote: "When I have to hunt for an old email, the minute it takes is not the problem. I lose the thread of whatever I was doing. That's why the links and bits of text I send often live in snippets, so I have one less reason to go digging in the inbox."
cta:
  heading: "Find it with search, track it elsewhere"
  text: "Search helps when you know what you are looking for. BearlyMail works on top of Gmail and deals with mail you have not seen yet: it scores new messages for priority, sorts them into categories it learns, and delivers the non-urgent ones in batches."
  inline: "BearlyMail can keep that list for you. The messages you star become to-dos, ordered by priority, and a separate Follow Up view gathers the threads where someone owes you a reply."
---

Gmail search operators are short commands, such as `from:`, `older_than:` and `has:attachment`, that you type into the search box to narrow the results. Two or three combined are usually enough to find an old email. For example, `from:dana filename:pdf after:2026/03/01` brings up the PDFs Dana has sent you since the start of March.

The full list comes first. If you would rather paste something and go, skip to [13 searches for work](#gmail-searches-to-copy-for-work), from the email where someone approved a cost to last month's receipts. After those come a method for the message that will not turn up, and ways to stop retyping the searches you use every week.

## The Gmail search operators that matter

All of these come from [Google's official list](https://support.google.com/mail/answer/7190?hl=en). The names in the examples are placeholders.

### People

| Operator | Finds | Example |
| --- | --- | --- |
| `from:` | Mail from someone | `from:amy@example.com` |
| `to:` | Mail sent to someone | `to:me` |
| `cc:` / `bcc:` | Mail with someone in Cc or Bcc | `cc:john@example.com` |
| `list:` | Mail from a mailing list | `list:team@example.com` |
| `deliveredto:` | Mail delivered to one of your addresses | `deliveredto:you@example.com` |

Searching for an address can also bring up mail from that person's aliases and Drive files they shared. To limit it to the address itself, Google suggests [putting the search in quotes](https://support.google.com/mail/answer/6593?hl=en&co=GENIE.Platform%3DDesktop): `"from:amy@example.com"`.

### Dates

| Operator | Finds | Example |
| --- | --- | --- |
| `after:` / `before:` | A fixed date range | `after:2026/03/01 before:2026/04/01` |
| `newer_than:` | The recent past, in d, m or y | `newer_than:2d` |
| `older_than:` | Anything beyond an age | `older_than:1y` |

### Content

| Operator | Finds | Example |
| --- | --- | --- |
| `subject:` | Words in the subject line | `subject:renewal` |
| `" "` | An exact word or phrase | `"statement of work"` |
| `+` | One word matched exactly | `+quote` |
| `AROUND` | Two words near each other | `price AROUND 10 renewal` |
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
| `in:anywhere` | Everything, with Spam and Trash | `in:anywhere proposal` |

The `category:` operator is for people who use Gmail's inbox categories. If your work account shows one inbox with no tabs, test it before you rely on it. Besides the tabs you can see, it accepts `purchases` and `reservations`. The second one [finds flight, hotel and restaurant bookings](https://support.google.com/mail/answer/3094499?hl=en), even though Reservations is not a tab you can add.

Google's list has a few more, such as `header:`, which our [Gmail filter recipes](/blog/best-gmail-filters/) use to pick out routine meeting replies.

## How do you combine Gmail search operators?

Four rules cover it.

**A space means "and".** `from:amy subject:invoice` needs both to be true. You can also write `AND`.

**`OR` means either.** Write it in capitals: `from:amy OR from:david`. Curly brackets do the same job: `{from:amy from:david}`.

**A minus sign means "not".** `renewal -newsletter` leaves out anything mentioning a newsletter. It works on operators too: `has:attachment -filename:ics`.

**Parentheses group.** `subject:(invoice overdue)` looks for both words in the subject.

Put them together and you can be very specific:

```text
from:(amy OR david) has:attachment -filename:ics after:2026/01/01
```

That reads: attachments from Amy or David since January 1, except calendar files.

### Why emails you did not ask for appear

This happens for two reasons, and both matter if you plan to select all the results and delete them.

**Gmail returns whole conversations.** Search for `-is:starred` and you may see a conversation with a star on it. Gmail [finds matching messages first](https://support.google.com/mail/answer/7190?hl=en), then shows the conversation each belongs to. If one message in a thread has no star, the thread qualifies.

**Gmail fills an empty page.** Google says a search with no results can [show related results instead](https://support.google.com/mail/answer/6593?hl=en&co=GENIE.Platform%3DDesktop). Open one or two and check that they really fit your query.

There is a fuller safety check for bulk deletes in [how to clean up your Gmail inbox](/blog/clean-up-gmail/).

## Gmail searches to copy for work

| You want to find... | Search |
| --- | --- |
| The email where someone said yes | `from:dana (approved OR "go ahead" OR "sounds good")` |
| A contract, name forgotten | `has:attachment (contract OR agreement)` |
| A PDF someone sent over six months ago | `from:amy filename:pdf older_than:6m` |
| Everything to or from one client company | `{from:example.com to:example.com}` |
| Unread mail from customers and anyone else outside your company | `is:unread from:(-@example.com)` |
| What was sent to you while you were on vacation | `to:me after:2026/08/03 before:2026/08/17` |
| Unread mail addressed to you, not to a list | `to:me -category:forums is:unread` |
| Receipts for last month's expense report | `{receipt invoice "order confirmation"} after:2026/11/01 before:2026/12/01` |
| Flights and hotels for work trips | `category:reservations newer_than:6m` |
| The proposal you sent | `from:me to:amy subject:proposal` |
| Old attachments using up space | `has:attachment larger:10M older_than:1y` |
| A message that disappeared | `in:anywhere from:amy newer_than:1m` |
| Threads you are waiting on, with an email over a week old | `label:waiting older_than:7d` |

Swap `example.com` for the client's domain in the fourth search and for your own in the fifth. The minus sign there is Google's own way to [catch mail from outside your organization](https://support.google.com/a/users/answer/9300019?hl=en). The last one needs a `waiting` label that you apply yourself. It goes by the age of the email, not the day you added the label. [Gmail labels](/blog/gmail-labels/) covers that small system. For more ways to slice the unread pile, see [how to find and clear unread emails in Gmail](/blog/gmail-unread-emails/).

## A method for finding a stubborn email

When a search fails, try giving it less. It is easy to remember a phrase that was never in the message. Work in this order:

1. **Who.** Type `from:` and a first name or company domain, usually the part you remember best.
2. **When.** Add a generous range. If you think March, search February to April.
3. **What.** Add one word, the most unusual one. "Refund" beats "question". If all you have is an order number with a dash in it, try the longer half alone, because Gmail [reads the two halves as separate numbers](https://support.google.com/mail/answer/7190?hl=en).
4. **Loosen.** Still nothing? Remove the last term you added.
5. **Look everywhere.** Add `in:anywhere` to include Spam and Trash. Deleted mail is [gone for good after 30 days](https://support.google.com/mail/answer/7401?hl=en).
6. **Try the other direction.** Search `from:me to:amy`. Your own reply often quotes the message you need.

Also check the order of the results. Gmail can sort by **Most relevant** or [**Most recent**](https://support.google.com/mail/answer/6593?hl=en&co=GENIE.Platform%3DDesktop). If you are looking for the latest version of something, switch to most recent above the list.

## Gmail advanced search without typing operators

If you do not want to learn syntax, click **Show search options** in the search box. [The form has fields](https://support.google.com/mail/answer/90559?hl=en) for From, To, Subject, Has the words, Doesn't have, Size and Date within, plus a "Has attachment" checkbox. Its **Search** menu sets where to look, such as in one label or in **Mail & Spam & Trash**.

You can also search for a plain word first, then narrow the results with the chips under the search box. They include **From**, **To**, **Any time**, **Has attachment**, **Is unread** and **Exclude calendar updates**.

The form is good for one-off searches. Operators are quicker once you know five or six, and they cover conditions the form has no field for, such as `is:important` or `has:nouserlabels`. You can also type those into "Has the words".

On the Business and Enterprise editions of Google Workspace, you can also ask a question in plain words, such as which invoices from one supplier are still unpaid, and get an AI answer above the results. It is [on by default if your administrator allows Gemini in Gmail](https://workspaceupdates.googleblog.com/2026/04/search-faster-and-smarter-with-ai-overviews-in-Gmail-search.html) and you have not turned off smart features. On a personal account it needs a paid Google AI plan. Check any answer about money against the emails themselves. To see the normal list instead, type an operator such as `from:`, which [turns the AI Overview off](https://support.google.com/mail/answer/16789526?hl=en&co=GENIE.Platform%3DDesktop) for that search.

## How to save a Gmail search

If you run the same search every week, stop typing it.

**Turn it into a filter.** With the results on screen, open **Show search options** and click **Create filter**. Check **Apply the label** and pick one. To include existing mail, also check **Also apply filter to matching conversations**. Click **Create filter** again, and your saved search is a label in the sidebar. This suits conditions that never change, such as a sender or a file type. Avoid it for relative dates and statuses like `is:unread`, since a filter is meant to act on mail as it arrives, not to keep checking it. There are ready-made examples in [12 Gmail filters](/blog/best-gmail-filters/).

**Make it an inbox section.** The Multiple inboxes layout shows search results beside your inbox. It handles changing conditions well, so `is:unread is:important` or `label:waiting older_than:7d` stay current. Setup is in [Gmail multiple inboxes](/blog/gmail-multiple-inboxes/).

**Bookmark the page.** Run a search in your browser and bookmark it like any other page. Open the bookmark once to check that it returns you to the results.

<!-- quote -->

## Where Gmail search falls short

For finding old mail, search can replace most hand filing. We go through the evidence in [folders or search](/blog/email-folders-vs-search/). It leaves two gaps.

**You have to remember something.** Search needs a name, a rough date or a word to work with. If you deal with many near-identical messages, such as invoices from dozens of suppliers, give them a label and let a filter apply it.

**It only answers when asked.** Search cannot tell you what you have forgotten to do. For that you need a list, a label or a reminder.

<!-- cta -->

## Five to learn first

Use these for a week before you bother with any others:

1. `from:`
2. `newer_than:` and `older_than:`
3. `has:attachment`
4. `is:unread`
5. The minus sign

With [shortcuts on](https://support.google.com/mail/answer/6594?hl=en), press `/` to jump to the search box. Try one now: `is:unread older_than:1m` shows the unread mail you have already lived without for a month. More guides like this one are in the [Gmail category](/blog/category/gmail/).

## Sources

- Google (2026). [Refine searches in Gmail](https://support.google.com/mail/answer/7190?hl=en). Gmail Help.
- Google (2026). [Search in Gmail](https://support.google.com/mail/answer/6593?hl=en&co=GENIE.Platform%3DDesktop). Gmail Help.
- Google (2026). [Organize your emails into categories](https://support.google.com/mail/answer/3094499?hl=en). Gmail Help.
- Google (2026). [Delete messages in Gmail](https://support.google.com/mail/answer/7401?hl=en). Gmail Help.
- Google (2026). [Use Gmail with a screen reader](https://support.google.com/mail/answer/90559?hl=en) (lists the advanced search fields and filter actions). Gmail Help.
- Google (2026). [Get an AI Overview in Gmail search](https://support.google.com/mail/answer/16789526?hl=en&co=GENIE.Platform%3DDesktop). Gmail Help.
- Google (2026). [Search faster and smarter with AI Overviews in Gmail search](https://workspaceupdates.googleblog.com/2026/04/search-faster-and-smarter-with-ai-overviews-in-Gmail-search.html). Google Workspace Updates, April 22.
- Google (2026). [Advanced Gmail filters for work or school](https://support.google.com/a/users/answer/9300019?hl=en). Google Workspace Learning Center.
- Google (2026). [Keyboard shortcuts for Gmail](https://support.google.com/mail/answer/6594?hl=en). Gmail Help.
