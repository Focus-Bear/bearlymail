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
---

Gmail search operators are short commands, such as `from:`, `older_than:` and `has:attachment`, that you type into the search box to narrow the results. Two or three combined are usually enough to find an old email. For example, `from:dana filename:pdf after:2026/03/01` brings up the PDFs Dana has sent you since the start of March.

If you would rather paste something and go, skip to [13 searches for work](#gmail-searches-to-copy-for-work), from the email where someone approved a cost to last month's receipts. The [full list](#the-gmail-search-operators-that-matter) comes before them. After them come a method for the message that will not turn up, and ways to stop retyping the searches you use every week.

## Gmail started as a search box

Paul Buchheit's email was a mess, [by his own account](https://blog.google/products-and-platforms/products/gmail/email-is-50-years-old-and-still-where-its/). Important messages were buried, conversations were a jumble, and all of it was stuck on one computer.

Buchheit was an engineer at Google, and his previous project had been the Usenet search in Google Groups. He took that code and put his own email into it. "The first version of Gmail was literally written in a day," he [wrote later](https://paulbuchheit.blogspot.com/2009/01/communicating-with-code.html). It wasn't very impressive, he admits. But it was live, and other people could use it, as long as what they wanted to search was Paul Buchheit's mail.

The public had to wait. About two and a half years of work followed, with the front end rewritten about six times and the back end three times, before Gmail launched on April 1, 2004.

Look at what came first, though. The one-day version could do nothing to tidy a messy inbox. All it could do was answer questions about one. That is good news if yours looks the way his did: you don't have to file anything before you can find it. You need a few of the words below.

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

When the first search turns up the approval you were after, forward that email itself. Your memory of what Dana agreed to in March is open to debate. Her own "go ahead", with the date on it, settles the matter.

## A method for finding a stubborn email

When a search fails, try giving it less. It is easy to remember a phrase that was never in the message. Work in this order:

1. **Who.** Type `from:` and a first name or company domain, usually the part you remember best.
2. **When.** Add a generous range. If you think March, search February to April.
3. **What.** Add one word, the most unusual one. "Refund" beats "question". If all you have is an order number with a dash in it, try the longer half alone, because Gmail [reads the two halves as separate numbers](https://support.google.com/mail/answer/7190?hl=en).
4. **Loosen.** Still nothing? Remove the last term you added.
5. **Look everywhere.** Add `in:anywhere` to include Spam and Trash. Deleted mail is [gone for good after 30 days](https://support.google.com/mail/answer/7401?hl=en).
6. **Try the other direction.** Search `from:me to:amy`. Your own reply often quotes the message you need.

Also check the order of the results. Gmail can sort by **Most relevant** or [**Most recent**](https://support.google.com/mail/answer/6593?hl=en&co=GENIE.Platform%3DDesktop). If you are looking for the latest version of something, switch to most recent above the list.

Here is how that can go. Finance is waiting to hear what Amy quoted for the trade show booth, some time around March. You type `from:amy` and get pages of mail. You add a range from February to April, and the list is short enough to read. You add "booth", and the email you want isn't there. So you do step 4 and take "booth" off again, and there it is, under the subject line "Re: Thursday". Amy had called it a stand.

If all six steps fail, stop searching and ask. It costs Amy a minute, and finance can stop waiting:

> Hi Amy, could you resend the price you gave us for the booth in the spring? I can't find my copy, and I'd like us both to be working from the same number.

## Gmail advanced search without typing operators

If you do not want to learn syntax, click **Show search options** in the search box. [The form has fields](https://support.google.com/mail/answer/90559?hl=en) for From, To, Subject, Has the words, Doesn't have, Size and Date within, plus a "Has attachment" checkbox. Its **Search** menu sets where to look, such as in one label or in **Mail & Spam & Trash**.

You can also search for a plain word first, then narrow the results with the chips under the search box. They include **From**, **To**, **Any time**, **Has attachment**, **Is unread** and **Exclude calendar updates**.

The form is good for one-off searches. Operators are quicker once you know five or six, and they cover conditions the form has no field for, such as `is:important` or `has:nouserlabels`. You can also type those into "Has the words".

On the Business and Enterprise editions of Google Workspace, you can also ask a question in plain words, such as which invoices from one supplier are still unpaid, and get an AI answer above the results. It is [on by default if your administrator allows Gemini in Gmail](https://workspaceupdates.googleblog.com/2026/04/search-faster-and-smarter-with-ai-overviews-in-Gmail-search.html) and you have not turned off smart features. On a personal account it needs a paid Google AI plan. Check any answer about money against the emails themselves. To see the normal list instead, type an operator such as `from:`, which [turns the AI Overview off](https://support.google.com/mail/answer/16789526?hl=en&co=GENIE.Platform%3DDesktop) for that search.

## How to save a Gmail search

If you run the same search every week, stop typing it.

**Turn it into a filter.** With the results on screen, open **Show search options** and click **Create filter**. Check **Apply the label** and pick one. To include existing mail, also check **Also apply filter to matching conversations**. Click **Create filter** again, and your saved search is a label in the sidebar. This suits conditions that never change, such as a sender or a file type. Avoid it for relative dates and statuses like `is:unread`, since a filter is meant to act on mail as it arrives, not to keep checking it. There are ready-made examples in [12 Gmail filters](/blog/best-gmail-filters/).

**Make it an inbox section.** The Multiple inboxes layout shows search results beside your inbox. It handles changing conditions well, so `is:unread is:important` or `label:waiting older_than:7d` stay current. Setup is in [Gmail multiple inboxes](/blog/gmail-multiple-inboxes/).

**Bookmark the page.** Run a search in your browser and bookmark it like any other page. Open the bookmark once to check that it returns you to the results. Jeremy Nagel, who founded BearlyMail, once used links like that to stay out of his own inbox:

> "While processing the backlog, I wanted to avoid looking at new emails because that would be distracting. I used direct links to the starred list (search for is:starred -in:snoozed)."
>
> Jeremy Nagel, Founder of BearlyMail

The part with the minus sign leaves out whatever you have snoozed for later, so the page holds only what you have starred and can work on now. Bookmark the same search, and open the bookmark instead of the inbox whenever you have old mail to get through.

## Where Gmail search falls short

For finding old mail, search can replace most hand filing. We go through the evidence in [folders or search](/blog/email-folders-vs-search/). It leaves two gaps.

**You have to remember something.** Search needs a name, a rough date or a word to work with. If you deal with many near-identical messages, such as invoices from dozens of suppliers, give them a label and let a filter apply it.

**It only answers when asked.** That was true of the one-day version, and it still is. Search cannot tell you what you have forgotten to do. For that you need a list, a label or a reminder.

> BearlyMail keeps that list for you. Star an email and it goes into Action, highest priority score first. Set a time for the answer when you reply, and a thread that misses it turns up in Follow Up. [Try BearlyMail free](/login)

## Five to learn first

The first version of Gmail took a day. Give these five a week before you bother with any others:

1. `from:`
2. `newer_than:` and `older_than:`
3. `has:attachment`
4. `is:unread`
5. The minus sign

With [shortcuts on](https://support.google.com/mail/answer/6594?hl=en), press `/` to jump to the search box. Try one now: `is:unread older_than:1m` shows the unread mail you have already lived without for a month. More guides like this one are in the [Gmail category](/blog/category/gmail/).

## How BearlyMail helps when you don't know what to search for

BearlyMail is our own product: an email client for the browser, on top of a Gmail, Google Workspace or Microsoft 365 account. What it adds to search depends on how much you remember.

### You remember exactly

Gmail's own operators are hard to beat here. `has:attachment larger:10M older_than:1y` means one thing, and no AI has to guess at what you meant. When you need every match, for a dispute or a clean-out, use them.

### You remember roughly

BearlyMail passes what you type on to your mail service, so start with the words you do remember, such as "trade show" for the price Amy gave you in spring. With Gmail, the operators above work there too. If you are in the middle of answering Amy, open Ask AI on the thread and ask which other emails mention the price. It looks through your recent mail and names the ones that fit while the reply is still on the screen.

### You have forgotten it exists

Nobody searches for a promise they have forgotten making. So when Amy asks for your floor plan, star her email. It moves to a list called Action, where the highest priority score comes first. When the question is yours, ask it in a reply and choose 3 days under "Expect a reply within". If Amy stays quiet, the thread appears in Follow Up with the number of days since she last wrote.

### You are trying not to look

This is what Jeremy's bookmark was for. In BearlyMail, new mail that isn't urgent stays out of sight until the next delivery, two to four times a day. And while there's still work in Action, opening the low-priority pile costs you 30 presses of a button.

That holding back has a side effect you should know about. If a colleague says "I've just sent it" and you can't see it, the email may be waiting for its delivery time. Look in Gmail, where it has been all along. Nothing will pop up when it's delivered either, because BearlyMail has no alerts.

Try it for 7 days, no card required. Staying on Starter is $5 a month. Not paying is fine too, and leaves you with AI on 100 emails a month.

[Try BearlyMail free](/login)

## Sources

- Buchheit, P. (2009). [Communicating with code](https://paulbuchheit.blogspot.com/2009/01/communicating-with-code.html). Paul Buchheit's blog.
- Google (2021). [Email is 50 years old, and still where it's @](https://blog.google/products-and-platforms/products/gmail/email-is-50-years-old-and-still-where-its/) (quotes Buchheit's 2005 account). The Keyword.
- Google (2026). [Refine searches in Gmail](https://support.google.com/mail/answer/7190?hl=en). Gmail Help.
- Google (2026). [Search in Gmail](https://support.google.com/mail/answer/6593?hl=en&co=GENIE.Platform%3DDesktop). Gmail Help.
- Google (2026). [Organize your emails into categories](https://support.google.com/mail/answer/3094499?hl=en). Gmail Help.
- Google (2026). [Delete messages in Gmail](https://support.google.com/mail/answer/7401?hl=en). Gmail Help.
- Google (2026). [Use Gmail with a screen reader](https://support.google.com/mail/answer/90559?hl=en) (lists the advanced search fields and filter actions). Gmail Help.
- Google (2026). [Get an AI Overview in Gmail search](https://support.google.com/mail/answer/16789526?hl=en&co=GENIE.Platform%3DDesktop). Gmail Help.
- Google (2026). [Search faster and smarter with AI Overviews in Gmail search](https://workspaceupdates.googleblog.com/2026/04/search-faster-and-smarter-with-ai-overviews-in-Gmail-search.html). Google Workspace Updates, April 22.
- Google (2026). [Advanced Gmail filters for work or school](https://support.google.com/a/users/answer/9300019?hl=en). Google Workspace Learning Center.
- Google (2026). [Keyboard shortcuts for Gmail](https://support.google.com/mail/answer/6594?hl=en). Gmail Help.
