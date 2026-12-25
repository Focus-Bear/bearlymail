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
  - "Label and archive, and leave the delete action alone. Search can still find an archived mistake, while Trash empties after 30 days."
  - "Keep unpaid bills, security warnings and outage alerts out of any filter that skips the inbox."
  - "Begin with three filters, including one that lifts mail from key people, and check what they caught after seven days."
faq:
  - q: "How do I create a filter in Gmail?"
    a: "On a computer, click Show search options in the Gmail search box, enter your criteria, and click Create filter at the bottom of the window. Check the boxes for what you want done with matching mail, for example adding a label or keeping it out of the inbox, then click Create filter again. Google only describes these steps for a computer, so use a browser."
  - q: "Do Gmail filters apply to old emails?"
    a: "They can. When you choose the filter's actions, check Also apply filter to matching conversations before you click Create filter. Existing mail that fits the search then gets the same treatment. Forwarding is the exception: a filter that forwards mail only affects new messages. Run the query as a normal search first so you know what will change."
  - q: "Can a Gmail filter use more than one sender?"
    a: "Yes. Separate the addresses with OR in capital letters, and wrap them in parentheses if you use the search box: from:(ana@example.com OR ben@example.com). You can also use curly brackets, as in {from:ana@example.com from:ben@example.com}. Both mean that a message from any of the listed people will match."
  - q: "How do I edit or delete a Gmail filter?"
    a: "On a computer, click Settings, then See all settings, then the Filters and Blocked Addresses tab. Find the filter and click Edit or Delete. After an edit, click Continue and then Update filter to save it. To confirm a deletion, click OK. The same page can export your filters as an .xml file, which makes a handy backup."
  - q: "What is the difference between a Gmail filter and a label?"
    a: "A label is a tag on a message. A filter is a rule that acts on messages that match a search. The two work together: a filter can apply a label automatically, archive the message, star it, mark it as important or delete it. You can use labels by hand without any filters at all."
quote: "Automation is a trap I know well. Some jobs take seconds by hand and are maddeningly hard to automate. If a filter needs its fourth exception, I'd rather just archive the thing myself."
cta:
  heading: "For the mail no filter can describe"
  text: "BearlyMail works on top of Gmail and scores every email from 0 to 100, so a message that matches no rule still gets sorted. Non-urgent mail waits for delivery times you choose. A learned score is harder to inspect than a rule, so keep the filters you trust."
  inline: "If your mail is too varied for rules, BearlyMail learns its own categories from the email you receive and sorts new messages into them. There is no query to write or keep up to date."
---

The best Gmail filters handle mail you can recognize without reading it: receipts, newsletters, calendar replies, tool alerts and messages where you are only copied. Below are 12 recipes. Each gives you a query to paste into Gmail and the action to choose.

You do not need all 12. Pick the three that match the clutter you see most, which takes about ten minutes, and add others when a new pattern annoys you. If you only have five minutes, set up recipe 9 with the addresses of your key people.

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

This one earns its keep at tax time. The word `invoice` is missing on purpose, because a bill you still have to pay should stay in front of you. Add `OR invoice` only if all your bills are paid automatically. A tighter version names the shops you buy from, which also avoids catching a message titled "Please confirm receipt": `from:(shop@example.com OR orders@example.com)`. Either way, open the label once a week. If there is a receipt for something you did not buy, you want to know early.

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

Project trackers, monitoring services and shared documents can send dozens of messages a day. The two exclusions keep alerts about you in the inbox. Open one of those emails and copy the exact phrase it uses, since each tool words it differently. If the same address also sends security warnings, billing notices or outage alerts, exclude their wording too, or label without archiving. An alert that is never useful is better turned off in the tool itself.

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

Being in Cc usually means "for your information", but people do put questions to someone they have copied. The label lets you pass over these messages while you deal with mail addressed to you, then read them together once a day. It suits people in large project threads. If your team is careless about who goes in the To line, the label will tell you little, so read the first 20 search results before you save it. If the search finds nothing although you know people copy you, remove the `-to:` part and search for `cc:` on its own.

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

Keep this to people whose mail you would want to see the same day. Five is plenty. Once 30 people are on it, it stops telling you anything. If you use [Gmail Priority Inbox](/blog/gmail-priority-inbox/), the important mark helps their mail reach the top section.

The star gives you a ready-made list with `is:starred`. If stars are already your to-do list, apply a label such as `key-people` instead, because some of this mail will need nothing from you.

We left out Never send it to Spam, because someone who forges your manager's address would get the same free pass.

### 10. A sender that keeps landing in Spam

```text
from:(*@example.org)
```

**Actions:** Never send it to Spam.

Try the simpler fixes first. Open Spam, select the message and click **Not spam**, or add the sender to your contacts. According to Google, [either one](https://support.google.com/mail/answer/1366858?hl=en) keeps that sender's future mail out of Spam.

The filter is for a school or club that writes from several addresses at one domain. Copy the domain from a real message and check the spelling. A message that forges the domain will get through as well, so do not do this for a bank, or for anyone who sends you invoices. Never use it for a public mail domain such as gmail.com, or you would be waving through strangers.

## Gmail filters that sort by address

### 11. Sign-ups with a plus address

```text
to:you+shopping@gmail.com
```

**Actions:** Apply the label `shopping`, Skip the Inbox (Archive it).

Gmail delivers mail sent to your address with [a plus sign and a word added](https://support.google.com/a/users/answer/9282734?hl=en) before the @. Give `you+shopping@gmail.com` to stores and `you+events@gmail.com` to ticket sites, and one filter covers every sender in that group, including ones you have not met yet. Some sign-up forms reject the plus sign, so keep a fallback.

Remember where this mail goes. Account confirmation links, late-delivery notices and refund problems will all be waiting under the label. For anything with a date on it, such as tickets, label without archiving.

### 12. People outside your company

```text
from:(-@example.com) to:you@example.com -unsubscribe
```

**Actions:** Apply the label `external`.

Put your company's domain in the first part. It matches every sender outside that domain, an idea from Google's list of work filters. We added the other two terms so that the label lands on mail addressed to you and skips most bulk mail.

A colleague who needs an answer can find you in chat. A customer or a job candidate may have no other way to reach you, and the label makes their messages easy to spot. Leave this one out on a personal account.

## All 12 at a glance

| Filter | Leaves the inbox? | Risk of hiding something |
| --- | --- | --- |
| 1. Receipts | Yes | Low, but high if you add `invoice` and pay bills by hand |
| 2. Chosen newsletters | Yes | Low |
| 3. Unsubscribe link | Not at first | High |
| 4. Tool alerts | Yes | Medium |
| 5. Drive shares | No | None |
| 6. Cc only | No | None |
| 7. Routine RSVPs | Yes | Low |
| 8. Calendar changes | No | None |
| 9. Key people | No | None |
| 10. Never Spam | No | None, but may let junk or a forged sender in |
| 11. Plus address | Yes | Medium, because refunds and delivery problems go there too |
| 12. Outside your company | No | None |

For a first three, take 1, 7 and 9, which are easy to check. If you rarely organize meetings, swap 7 for 2.

## How to write your own filter

Look at the last 50 messages in your inbox and find a sender or phrase that appears three or more times. Build your next filter around it:

- **Start from a message.** Select it, click **More**, then **Filter messages like these**. Carry on from step 3 at the top of this article.
- **Prefer senders to words.** `from:` is precise. A word can turn up anywhere.
- **Group alternatives.** `OR` must be in capitals, and parentheses keep it contained.
- **Subtract exceptions.** A minus sign excludes: `subject:report -from:manager@example.com`.
- **Reuse one label.** Several filters can feed `read-later`. Six labels are easier to check than twenty. [Gmail labels](/blog/gmail-labels/) explains how to choose them.

Filters use the same [operators as Gmail search](https://support.google.com/mail/answer/7190?hl=en), so our guide to [Gmail search operators](/blog/gmail-search-operators/) doubles as a filter reference.

## Where Gmail filters fall short

**They match text, not meaning.** A filter cannot tell a routine alert from the one that says the site is down, unless you predicted the difference in wording.

**Replies can slip through.** Google notes that a reply to a filtered message is [only filtered if it meets the same criteria](https://support.google.com/mail/answer/6579?hl=en). A conversation can start in a label and continue in your inbox.

**They need maintenance.** Senders change addresses. Every three months, open **Settings** > **See all settings** > **Filters and Blocked Addresses** and run each filter's query as a search with `newer_than:3m` on the end. If none of the results fit any more, that filter has stopped catching mail and can go.

**They hide mail quietly.** Any filter that skips the inbox needs a time when you look at its label. If you know you will not look, label without archiving.

<!-- cta -->

## Set up your first three today

1. Paste recipe 1 into search, adjust it, and save it with a `receipts` label.
2. Save recipe 7 so routine RSVPs skip the inbox.
3. Save recipe 9 with no more than five addresses.
4. In a week, open the `receipts` label and search `in:archive newer_than:7d`. If something important is hiding there, tighten the query.

Once those three behave, [how to organize Gmail](/blog/how-to-organize-gmail/) shows where filters fit alongside labels and the inbox layout. More guides are in the [Gmail category](/blog/category/gmail/).

## Sources

- Google (2026). [Create rules to filter your emails](https://support.google.com/mail/answer/6579?hl=en). Gmail Help.
- Google (2026). [Use Gmail with a screen reader](https://support.google.com/mail/answer/90559?hl=en) (lists the filter fields and actions). Gmail Help.
- Google (2026). [Refine searches in Gmail](https://support.google.com/mail/answer/7190?hl=en). Gmail Help.
- Google (2026). [Delete messages in Gmail](https://support.google.com/mail/answer/7401?hl=en). Gmail Help.
- Google (2026). [Report spam in Gmail](https://support.google.com/mail/answer/1366858?hl=en). Gmail Help.
- Google (2026). [Advanced Gmail filters for work or school](https://support.google.com/a/users/answer/9300019?hl=en). Google Workspace Learning Center.
- Google (2026). [Tips to optimize your Gmail inbox](https://support.google.com/a/users/answer/9282734?hl=en). Google Workspace Learning Center.
- Google (2026). [Filter & organize Calendar notifications in Gmail](https://support.google.com/calendar/answer/17366804?hl=en). Google Calendar Help.
- Google (2026). [Organize your emails into categories](https://support.google.com/mail/answer/3094499?hl=en). Gmail Help.
