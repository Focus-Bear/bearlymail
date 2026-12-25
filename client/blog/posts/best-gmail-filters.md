---
title: "12 Gmail Filters That Sort Your Inbox for You"
description: "The best Gmail filters to copy and paste: 12 recipes with exact search queries for receipts, newsletters, calendar replies, Cc mail and key people."
date: 2026-12-25
category: gmail
keyword: best gmail filters
keywords: [gmail filters, useful gmail filters, gmail filter examples, how to create filters in gmail]
imageAlt: "Water being poured from a copper kettle into a coffee filter, seen from above"
takeaways:
  - "The best filters catch predictable mail: receipts, newsletters, calendar replies, tool alerts and Cc copies."
  - "Paste each query into the main search box first. If the results contain mail you would miss, tighten the query before you save the filter."
  - "Label and archive is safer than delete. A mistake stays findable."
  - "Give important people a filter too, one that stars their mail and marks it as important."
  - "Start with three filters, then add one a week. Check what they caught after seven days."
faq:
  - q: "How do I create a filter in Gmail?"
    a: "On a computer, click Show search options in the Gmail search box, enter your criteria, and click Create filter at the bottom of the window. Choose what should happen to matching mail, such as Apply the label or Skip the Inbox (Archive it), then click Create filter again. Google's instructions for creating filters are for Gmail on a computer."
  - q: "Do Gmail filters apply to old emails?"
    a: "They can. When you choose the filter's actions, tick Also apply filter to matching conversations before you click Create filter. Existing mail that fits the search then gets the same treatment. Forwarding is the exception: a filter that forwards mail only affects new messages. Run the query as a normal search first so you know what will change."
  - q: "Can a Gmail filter use more than one sender?"
    a: "Yes. Separate the addresses with OR in capital letters, and wrap them in parentheses if you use the search box: from:(ana@example.com OR ben@example.com). You can also use curly brackets, as in {from:ana@example.com from:ben@example.com}. Both mean that a message from any of the listed people will match."
  - q: "How do I edit or delete a Gmail filter?"
    a: "On a computer, click Settings, then See all settings, then the Filters and Blocked Addresses tab. Find the filter and click Edit or Delete. The same page lets you export selected filters as an .xml file and import them again, which is a handy way to keep a backup or copy a set to another account."
  - q: "What is the difference between a Gmail filter and a label?"
    a: "A label is a tag on a message. A filter is a rule that acts on messages that match a search. The two work together: a filter can apply a label automatically, archive the message, star it, mark it as important or delete it. You can use labels by hand without any filters at all."
quote: "Automation is a trap I know well. Some jobs take seconds by hand and are maddeningly hard to automate. If a filter needs its fourth exception, I'd rather just archive the thing myself."
cta:
  heading: "For the mail no filter can describe"
  text: "BearlyMail works on top of Gmail and scores every email from 0 to 100, so a message that matches no rule still gets sorted. Non-urgent mail waits for delivery times you choose. A learned score is harder to inspect than a rule, so keep the filters you trust."
  inline: "If your mail is too varied for rules, BearlyMail sorts it into categories it learns from what you receive, on top of the Gmail account you already have."
---

The best Gmail filters handle mail you can recognize without reading it: receipts, newsletters, calendar replies, tool alerts and messages where you are only copied. Below are 12 recipes. Each gives you a query to paste into Gmail and the action to choose.

You do not need all 12. Pick the three that match the clutter you see most, which takes about ten minutes, and add others when a new pattern annoys you. If you only have five minutes, set up recipe 9 with the names of your key people.

## How to add any of these Gmail filters

Filters are built [on a computer](https://support.google.com/mail/answer/6579?hl=en):

1. Paste the query into the Gmail search box and press Enter. Read the results.
2. If they look right, click **Show search options** in the search box.
3. Click **Create filter** at the bottom of the window.
4. Tick the actions listed in the recipe.
5. To treat existing mail the same way, tick **Also apply filter to matching conversations**.
6. Click **Create filter**.

Step 1 matters most. A filter does exactly what its search says, so the search results are your preview. Scan at least a page of them for anything you would have been upset to miss.

The [full set of actions](https://support.google.com/mail/answer/90559?hl=en) includes skipping the inbox, marking as read, starring, labeling, forwarding, deleting, never sending to Spam, sending a template, marking as important (or never important) and assigning a category.

In the recipes, replace anything at `example.com` with a real address. Create the label first, or while you save the filter.

## The best Gmail filters for clearing clutter

### 1. Receipts and invoices

```text
subject:(receipt OR invoice OR "order confirmation" OR "payment received")
```

**Actions:** Apply the label `receipts`, Skip the Inbox (Archive it).

This one earns its keep at tax time. If you invoice clients or approve bills, remove `invoice` from the query, because those messages need you to act. A tighter version names the senders you buy from: `from:(shop@example.com OR billing@example.com)`.

### 2. Newsletters you want to read later

```text
from:(news@example.com OR digest@example.org OR weekly@example.net)
```

**Actions:** Apply the label `read-later`, Skip the Inbox (Archive it).

List the newsletters you enjoy by address. Everything you do not enjoy should be [unsubscribed from](/blog/how-to-unsubscribe-from-emails/), not filtered. A filter hides an unwanted sender, but the mail keeps coming.

### 3. Everything with an unsubscribe link

```text
unsubscribe -from:(boss@example.com OR school@example.com)
```

**Actions:** Apply the label `bulk`. Leave Skip the Inbox off for the first week.

Bulk mail often contains the word "unsubscribe", which makes this a wide net. It is also the riskiest recipe here. It can catch event tickets, school notices, account warnings and a colleague forwarding a newsletter. Run it as label-only until you have built up the list of exceptions after `-from:`.

If you use Gmail's tabs, you may not need it. Google sorts marketing into [Promotions](https://support.google.com/mail/answer/3094499?hl=en) already.

<!-- quote -->

### 4. Alerts from tools

```text
from:(alerts@example.com OR notifications@example.com) -"mentioned you" -"assigned to you"
```

**Actions:** Apply the label `tools`, Skip the Inbox (Archive it).

Project trackers, monitoring services and shared documents can send dozens of messages a day. The two exclusions keep alerts about you in the inbox. Open one of those emails and copy the exact phrase it uses, since each tool words it differently. If an alert is never useful, turn it off in the tool itself.

### 5. Files shared from Google Drive

```text
from:drive-shares-dm-noreply@google.com
```

**Actions:** Apply the label `shared-files`.

The address comes from [Google's own list of work filters](https://support.google.com/a/users/answer/9300019?hl=en). Labeling without archiving suits most people, because a shared file often comes with a request attached. Archive too if shares arrive all day and people normally tell you about them elsewhere.

### 6. Mail where you are only copied

```text
cc:you@example.com -to:you@example.com
```

**Actions:** Apply the label `cc`, Skip the Inbox (Archive it).

Being in Cc usually means "for your information". This filter collects those messages so you can skim them once a day. It suits people in large project threads. It does not suit you if your team is careless about who goes in the To line. Test that by reading the first 20 search results. If more than two needed a reply from you, label them and leave them in the inbox.

## Gmail filters for calendar email

Calendar messages carry a hidden header that Gmail can search. Google publishes [the full list of tokens](https://support.google.com/calendar/answer/17366804?hl=en), so you can separate routine replies from ones that need attention. Compare the tokens below with that list, and run each search on its own before you turn it into a filter. If it finds nothing and you know you have such emails, the token may have changed.

### 7. Routine RSVPs

```text
header:X-Google-Calendar-Notification:rsvpAccepted OR header:X-Google-Calendar-Notification:rsvpTentative
```

**Actions:** Skip the Inbox (Archive it).

"Yes" and "maybe" replies are already visible on the event in your calendar. This filter leaves new invitations alone. That is an advantage over the older recipe that matches `invite.ics`, which can also match the invitations themselves.

### 8. Replies that change your plans

```text
header:X-Google-Calendar-Notification:rsvpProposeNewTime OR header:X-Google-Calendar-Notification:rsvpWithNote OR header:X-Google-Calendar-Notification:roomDeclined
```

**Actions:** Apply the label `calendar-check`, Star it.

These are the calendar emails that need a decision: someone proposed another time, left a note, or your room fell through.

## Gmail filters that protect important mail

Most filter lists only remove things. Two or three that lift mail up make the rest safer to use.

### 9. Key people

```text
from:(manager@example.com OR client@example.com OR partner@example.com)
```

**Actions:** Star it, Always mark it as important, Never send it to Spam.

Keep this to people whose mail you would want to see the same day. Five is plenty. Once 30 people are on it, it stops telling you anything. The star also gives you a ready-made list with `is:starred`. If you use [Gmail Priority Inbox](/blog/gmail-priority-inbox/), marking them important helps their mail reach the top section.

### 10. A sender that keeps landing in Spam

```text
from:(@example.org)
```

**Actions:** Never send it to Spam.

Use this for a school, clinic or small supplier whose genuine mail gets caught. Name the exact domain, and check the spelling against a real message. Do not do this for a large public mail domain, or you would be waving through strangers.

## Gmail filters for planning ahead

### 11. Sign-ups with a plus address

```text
to:you+shopping@gmail.com
```

**Actions:** Apply the label `shopping`, Skip the Inbox (Archive it).

Gmail delivers mail sent to your address with [a plus sign and a word added](https://support.google.com/a/users/answer/9282734?hl=en) before the @. Give `you+shopping@gmail.com` to stores and `you+events@gmail.com` to ticket sites, and one filter covers every sender in that group, including ones you have not met yet. Some sign-up forms reject the plus sign, so keep a fallback.

### 12. Large attachments

```text
has:attachment larger:10M
```

**Actions:** Apply the label `large`.

This does nothing for your inbox today. It pays off when storage runs low, because the heaviest messages are already in one place. The guide to [freeing up Gmail storage](/blog/clean-up-gmail-storage/) covers what to do with them.

## All 12 at a glance

| Filter | Leaves the inbox? | Risk of hiding something |
| --- | --- | --- |
| 1. Receipts | Yes | Medium if you handle invoices |
| 2. Chosen newsletters | Yes | Low |
| 3. Unsubscribe link | Not at first | High |
| 4. Tool alerts | Yes | Medium |
| 5. Drive shares | No | Low |
| 6. Cc only | Yes | Medium |
| 7. Routine RSVPs | Yes | Low |
| 8. Calendar changes | No | None |
| 9. Key people | No | None |
| 10. Never Spam | No | None, but may let junk in |
| 11. Plus address | Yes | Low |
| 12. Large attachments | No | None |

If you want a first three, take 1, 7 and 9. They suit most inboxes and are easy to check.

## How to write your own filter

Look at the last 50 messages in your inbox and find a sender or phrase that appears three or more times. That is your next filter. Then:

- **Start from a message.** Select it, click **More**, then **Filter messages like these**.
- **Prefer senders to words.** `from:` is precise. A word can turn up anywhere.
- **Group alternatives.** `OR` must be in capitals, and parentheses keep it contained.
- **Subtract exceptions.** A minus sign excludes: `subject:report -from:manager@example.com`.
- **Reuse one label.** Several filters can feed `read-later`. Six labels are easier to check than twenty. [Gmail labels](/blog/gmail-labels/) explains how to choose them.

The queries use the same syntax as search, so the [Gmail search operators](/blog/gmail-search-operators/) guide doubles as a filter reference.

## Where Gmail filters fall short

**They match text, not meaning.** A filter cannot tell a routine alert from the one that says the site is down, unless you predicted the difference in wording.

**Replies can slip through.** Google notes that a reply to a filtered message is [only filtered if it meets the same criteria](https://support.google.com/mail/answer/6579?hl=en). A conversation can start in a label and continue in your inbox.

**They need maintenance.** Senders change addresses. Put a reminder in your calendar every three months to open **Settings** > **See all settings** > **Filters and Blocked Addresses** and delete what no longer fires.

**They hide mail quietly.** Any filter that skips the inbox needs a time when you look at its label. If you know you will not look, label without archiving.

<!-- cta -->

## Set up your first three today

1. Paste recipe 1 into search, adjust it, and save it with a `receipts` label.
2. Save recipe 7 so routine RSVPs stop arriving.
3. Save recipe 9 with no more than five names.
4. In a week, open the `receipts` label and search `in:archive newer_than:7d`. If something important is hiding there, tighten the query.

For the rest of the setup, see the other guides in the [Gmail category](/blog/category/gmail/), starting with [how to organize Gmail](/blog/how-to-organize-gmail/).

## Sources

- Google (2026). [Create rules to filter your emails](https://support.google.com/mail/answer/6579?hl=en). Gmail Help.
- Google (2026). [Use Gmail with a screen reader](https://support.google.com/mail/answer/90559?hl=en) (lists the filter fields and actions). Gmail Help.
- Google (2026). [Refine searches in Gmail](https://support.google.com/mail/answer/7190?hl=en). Gmail Help.
- Google (2026). [Advanced Gmail filters for work or school](https://support.google.com/a/users/answer/9300019?hl=en). Google Workspace Learning Center.
- Google (2026). [Tips to optimize your Gmail inbox](https://support.google.com/a/users/answer/9282734?hl=en). Google Workspace Learning Center.
- Google (2026). [Filter & organize Calendar notifications in Gmail](https://support.google.com/calendar/answer/17366804?hl=en). Google Calendar Help.
- Google (2026). [Organize your emails into categories](https://support.google.com/mail/answer/3094499?hl=en). Gmail Help.
