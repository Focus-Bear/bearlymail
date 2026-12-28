---
title: "10 Best Outlook Rules for a Work Inbox"
description: "The best Outlook rules for a work inbox: ten recipes with conditions and actions to copy, plus which ones keep running when your computer is off."
date: 2026-12-25
category: outlook
keyword: best outlook rules
keywords: [best outlook rules for productivity, outlook rules to set up, outlook server side rules, do outlook rules run when computer is off]
imageAlt: "Row of seven numbered mailboxes on a wooden stand in front of a pale green wall"
takeaways:
  - "The best Outlook rules move predictable mail, such as newsletters, routine tool notifications and replies to your meeting invitations, and put a color on mail you may have to answer."
  - "Keep unpaid bills, security notices and CC mail in the inbox. A category makes them stand out without hiding them."
  - "Every rule that matches a message acts on it, from the top down, until one with Stop processing more rules switched on has run. Put the rules that protect mail first."
  - "Rules made in new Outlook, on the web or on a Mac run on the mail server, even with your computer off. Some rules made in classic Outlook wait until you open the app."
  - "New Outlook does not support rules for a Gmail account you added to it. Set up filters in Gmail for that one."
  - "Four times a year, read your rule list in a browser. If something there forwards your mail and you did not write it, tell IT the same day."
faq:
  - q: "Do Outlook rules run when my computer is off?"
    a: "Yes, if the mail server can do everything the rule asks. That covers every rule made in new Outlook, Outlook on the web, Outlook.com or Outlook for Mac. Classic Outlook for Windows can also make client-side rules, which wait until you open the app with the account that created them. It warns you when you save one."
  - q: "What does Stop processing more rules mean in Outlook?"
    a: "It tells Outlook to ignore the rules lower in your list once this rule has acted on a message. Without it, every rule that matches will act, so one rule could color a message and the next could move it away. Switch it on for rules that protect mail, and keep those at the top."
  - q: "How many rules can I have in Outlook?"
    a: "For work and school mailboxes on Exchange Online, Microsoft sets no maximum number. The limit is size: your enabled rules can take up 256 KB in total. Long names and many conditions use it up faster. Rules you have switched off do not count, so turn off old ones before you delete anything."
  - q: "Can I run an Outlook rule on emails I already have?"
    a: "In new Outlook, open File, Settings, Mail, Rules and select the run icon next to the rule. In classic Outlook, use Run Rules Now under Manage Rules & Alerts. On a Mac, open the three dots beside the rule and choose Run rule now. In a browser, use Archive, Move to or Sweep for mail that is already there."
  - q: "Why is my Outlook rule not working?"
    a: "Check four things. A client-side rule does nothing while classic Outlook is closed. A rule higher in the list may be set to stop the ones below it. A server-side rule cannot move mail to a folder that exists only on your computer. And rules in new Outlook do not cover a Gmail account that you added to it."
---

The best Outlook rules for a work inbox move the mail you could sort without opening it, and put a color on the mail you may have to answer. If you set up just three, send newsletters to a Reading folder, send routine tool notifications to a Notifications folder, and color the mail you are only copied on. The inbox gets shorter, and a question somebody asked you in CC is still in it.

## Thousands of emails, 66 in the inbox

A consultant at Microsoft once took four weeks off. Thousands of messages arrived while he was away, and in January 2010 he [described on his blog](https://learn.microsoft.com/en-nz/archive/blogs/jjameson/managing-email-effectively) what was waiting for him: "only 66 of them stayed in my Inbox folder."

He had 32 rules. Most moved mail from a distribution list into a folder, unless his name was in the To or Cc box, and one of those had put away 1,837 messages from a single SharePoint discussion list. A rule called High Priority protected mail from his managers from the rules further down. The last one took whatever wasn't addressed to him and dropped it in a folder named Low Priority Items, which, he admitted, he sometimes left for a week or more.

So his rules did three jobs: most filed, one protected, and the last swept up. Most of the ten recipes below file or protect. Sweeping has [a section of its own](#should-you-add-a-catch-all-rule), because a week is a long time for a customer who wrote to your team's shared address and is waiting for an answer.

## The ten best Outlook rules at a glance

Nobody needs all ten, so pick the rows that match your clutter and follow the links to the settings. A rule acts by itself as mail arrives. To read a message first and then file it in one click, set up a [Quick Step](/blog/outlook-quick-steps/). To mark a reply you owe, use [a flag](/blog/outlook-categories-and-flags/).

| Rule | What happens to the mail | Runs while classic Outlook is closed? |
| --- | --- | --- |
| [1. Newsletters](#1-newsletters-go-to-a-reading-folder) | Moves to Reading | Yes |
| [2. Tool notifications](#2-routine-tool-notifications-go-to-a-notifications-folder) | Moves to Notifications | Not with word exceptions |
| [3. Receipts](#3-receipts-go-to-a-receipts-folder) | Moves to Receipts | No, because it looks for words in the subject |
| [4. Busy mailing lists](#4-a-busy-mailing-list-gets-its-own-folder-unless-you-are-named) | Moves to a list folder | Yes, if you pick the list from the address book |
| [5. Mail you are copied on](#5-mail-you-are-only-copied-on-gets-a-color) | Gets a color, stays in the inbox | No |
| [6. Key people](#6-mail-from-key-people-gets-a-color) | Gets a color, stays in the inbox | No |
| [7. Bills and security notices](#7-bills-and-security-notices-get-a-color) | Gets a color, stays in the inbox | No |
| [8. Replies to your invitations](#8-replies-to-your-meeting-invitations-get-their-own-folder) | Moves to Meeting replies | Not with word exceptions |
| [9. One kind of request](#9-one-kind-of-request-goes-to-the-right-person) | Is passed to a colleague | Only if you do not match words |
| [10. Everything you send](#10-everything-you-send-waits-a-few-minutes) | Waits a few minutes | No, and only classic Outlook has this rule |

The last column is about rules made in classic Outlook for Windows. Make any of the first nine in new Outlook or in a browser, and it [runs on the mail server](#server-side-vs-client-side-do-outlook-rules-run-when-the-computer-is-off), even with your computer off.

## How to create a rule in each version of Outlook

**Check the account first.** New Outlook [does not support rules](https://support.microsoft.com/en-us/outlook/mail/manage-email-messages-by-using-rules-in-outlook) on accounts hosted elsewhere, such as Gmail. If your company's mail is on Google, copy one of these [12 Gmail filters](/blog/best-gmail-filters/) instead.

Then create the folders you need.

**New Outlook for Windows.** Right-click a message, choose **Rules > Create rule**, pick a folder and select **OK**. For other conditions, actions or exceptions, select **More options**, fill them in and select **Save**. Your rules are listed under **File > Settings > Mail > Rules**.

**Classic Outlook for Windows.** Right-click a message, choose **Rules > Create Rule**, check a condition and an action, and select **OK**. For a rule with a category or an exception, go to **File > Manage Rules & Alerts > New Rule**, work through the wizard with **Next**, and select **Finish**.

**Outlook on the web and Outlook.com.** Open **Settings > Mail > Rules** and select **Add new rule**. Name it, choose a condition and an action, add any exceptions, and select **Save**.

**Outlook for Mac.** Choose **Outlook > Settings > Rules**, then [**+Add Rule**](https://support.microsoft.com/en-us/outlook/create-a-rule-in-outlook-for-mac). Name it, choose a condition and an action, and save it.

**Phones.** The iPhone and Android apps have no rules page, so use a computer. If you have Copilot chat in Outlook, you can [ask it for a rule](https://support.microsoft.com/en-us/outlook/create-and-view-outlook-rules-with-microsoft-365-copilot) in plain language, even on a phone.

## 10 Outlook rules to set up

The labels differ a little between versions, so the recipes use plain words.

### 1. Newsletters go to a Reading folder

- **Condition:** from the newsletter's address.
- **Action:** move to "Reading".

Create this one by right-clicking an issue. First check that the address sends nothing else, because a vendor may use it for bills and account notices too. If you skipped the last three issues, [unsubscribe](/blog/how-to-unsubscribe-from-emails/) instead. If a sender ignores that and you have no account with them, change the action to **Delete**, which uses Deleted Items, so you can still find a mistake.

### 2. Routine tool notifications go to a Notifications folder

- **Condition:** from the address your project, ticketing or build tool writes from.
- **Action:** move to "Notifications".
- **Exception:** the subject or body includes the words the tool uses when it needs you, such as "assigned to you" or "mentioned you".

Copy those words from a real notification. GitHub gives you something better than words: a [Cc address that names the reason](https://docs.github.com/en/subscriptions-and-notifications/reference/email-notification-headers). Add the exception **Recipient address includes** with `mention@noreply.github.com` and `review_requested@noreply.github.com`, or pick from [the other reasons](/blog/engineering-manager-email/). Keep payroll, HR, sign-in and outage messages out of this rule, by sender or by wording.

### 3. Receipts go to a Receipts folder

- **Conditions:** from a supplier or service you buy from, and the subject includes "receipt" or "order confirmation".
- **Action:** move to "Receipts".

Use both conditions. The words alone would also file a client's "Please confirm receipt", and the sender alone would file that supplier's delivery problems. We left out "invoice" on purpose, because an invoice may be a bill you have not paid, and this rule would take it out of sight. Look into any receipt for something you did not buy.

### 4. A busy mailing list gets its own folder, unless you are named

- **Condition:** sent to the list's address.
- **Action:** move to a folder named after the list.
- **Exceptions:** I'm on the To or CC line, or the message is a meeting invite.

This is the consultant's workhorse, the kind of rule that filed 1,837 messages. The first exception was his too: it keeps a message in the inbox when someone adds your name next to the list's. Skip this rule for any list you have to read in full, such as one that customers write to. [Microsoft's best-practices guide](https://support.microsoft.com/en-us/outlook/best-practices-for-outlook) also advises against a folder for lists you must read, for major company news and for IT downtime notices.

### 5. Mail you are only copied on gets a color

- **Condition:** I'm on the CC line.
- **Action:** categorize as "CC".

Leave this mail in the inbox and read the colored messages together once a day. A CC folder looks tidier, but people sometimes ask the person in CC a question, and in a folder you would find it late.

### 6. Mail from key people gets a color

- **Condition:** from your manager or one of your most important clients. To cover everyone at a client, use **Sender address includes** with their domain, such as "@acme.com".
- **Action:** categorize, for example as a red "VIP", and turn on **Stop processing more rules**.

Then no rule further down can move the message, which is what High Priority did for the consultant's managers. If a dozen people are on the list, the color stops telling you anything.

### 7. Bills and security notices get a color

- **Condition:** the subject includes "invoice", "overdue", "payment failed", "security alert" or "password".
- **Action:** categorize as "Check today", and turn on **Stop processing more rules**.

This one is a guard, so put it at the top of your list. The color only means "look at this". Fake bills and fake warnings use the same words, so check the sender, and go to the company's site yourself without using a link in the email.

### 8. Replies to your meeting invitations get their own folder

- **Condition:** the message type is event responses.
- **Action:** move to "Meeting replies".
- **Exception:** the subject includes the words that refusals and proposed new times start with, such as "Declined".

Invite 30 people and their acceptances can fill a screen, although the meeting's own tracking tab already shows who has accepted. [Microsoft's guide](https://support.microsoft.com/en-us/outlook/best-practices-for-outlook) moves replies without a note to Deleted Items. A folder is safer, because now and then somebody accepts and adds a question. Open it before each meeting you run, and leave the invitations you receive in the inbox.

### 9. One kind of request goes to the right person

- **Condition:** the subject includes a fixed phrase, such as "room booking", or the mail was sent to a role address you look after.
- **Action:** redirect to the colleague who handles it.

A [redirected message keeps the original sender](https://support.microsoft.com/en-us/outlook/mail/manage-email-messages-by-using-rules-in-outlook), so your colleague's reply goes to the person who asked. With a forwarded one, the reply comes to you. Tell your colleague about the rule, and keep your own copy.

Exchange Online lets rules [pass a message on only once](https://learn.microsoft.com/en-us/office365/servicedescriptions/exchange-online-service-description/exchange-online-limits). If your colleague has a forwarding rule too, it will not act on this mail, and nobody is told. Check your organization's policy before sending work mail outside it. For more than one kind of request, read [How to Delegate Your Email](/blog/how-to-delegate-email/).

### 10. Everything you send waits a few minutes

This rule works on outgoing mail, and only in classic Outlook for Windows. [Microsoft's steps](https://support.microsoft.com/en-us/outlook/mail/delay-or-schedule-sending-email-messages-in-outlook), shortened:

1. Under **File > Manage Rules & Alerts > New Rule**, select **Apply rule on messages I send**, then **Next**.
2. Leave the conditions empty, select **Next**, and answer **Yes** to cover everything you send.
3. Check **defer delivery by a number of minutes**, click the underlined **a number of**, enter 2 (the limit is 120), and select **OK**, then **Next** twice.
4. Name the rule, check **Turn on this rule** and select **Finish**.

Two minutes is enough to notice a missing attachment. The mail waits in the Outbox and only leaves while Outlook is open and online, so check that the Outbox is empty before you shut down. New Outlook cannot do this by rule, but [Microsoft's comparison](https://support.microsoft.com/en-us/outlook/getstarted/feature-comparison-between-new-outlook-and-classic-outlook) lists Undo send there.

Jeremy Nagel founded BearlyMail. Before that he tried biochemistry, where nothing sits in an Outbox first:

> "I was not a good biochemist. My first experiments involved growing flasks of genetically engineered E-coli to extract protein. Simple enough - after all E-coli is practically indestructible - but I got distracted and forgot to take the bacteria off the shaker after the set time period. The protocol has to be followed exactly so we ended up having to throw out the flasks and start again."
>
> Jeremy Nagel, Founder of BearlyMail

He could at least start again. You can't with a price list that has gone to the wrong client, so set up the two minutes on a quiet afternoon, before the day you need them.

## Server-side vs client-side: do Outlook rules run when the computer is off?

It depends on who carries out the rule. [Microsoft's page on fixing rules](https://support.microsoft.com/en-us/outlook/mail/edit-or-fix-a-broken-rule-in-outlook) describes two kinds:

- **Server-side rules** ask only for things the mail server can do, such as moving one sender's mail to a folder. They run even when you are not signed in, so your phone receives mail already sorted.
- **Client-side rules** need Outlook itself for at least one condition or action. They wait until you open classic Outlook for Windows with the account that made them.

Only classic Outlook can make the second kind. A rule made in new Outlook, in a browser or on a Mac always runs on the server.

In classic Outlook, choices like these turn a rule into a client-side one:

- **Actions:** assigning a category, flagging, marking as read, permanently deleting, playing a sound, showing a desktop alert, printing.
- **Conditions:** looking for specific words in the subject, the body or the message header, or in the sender's or recipient's address.

When you save such a rule, classic Outlook warns you that "certain rules will only run when Outlook is on". If you need the rule to work overnight, make it in new Outlook or in a browser.

## Rule order and "Stop processing more rules"

Outlook works down your list from the top. Every rule that fits a message acts on it, until one with **Stop processing more rules** switched on has had its turn. The [rules below that one are then ignored](https://support.microsoft.com/en-us/outlook/mail/stop-processing-more-rules-in-outlook) for that message.

Say a software vendor sends you newsletters and an unpaid invoice from one address. With rule 7 at the top and set to stop, the invoice gets a color and stays in the inbox. Without the setting, rule 1 would act as well and move the invoice to Reading.

For these recipes, put rules 7 and 6 at the top, both set to stop. Then list 9, then 1, 2, 3 and 8, then 4, with the CC rule last. To move a rule, select it and use the up and down arrows.

Check the setting on every rule, because the default differs. It is on in Outlook on the web and Outlook for Mac. In classic Outlook it is on unless the rule has exceptions. In new Outlook and Outlook.com, you select it yourself. To change it:

- **New Outlook, web and Outlook.com:** under **Settings > Mail > Rules**, select **Edit** next to the rule, check **Stop processing more rules** and select **Save**.
- **Classic Outlook:** under **File > Manage Rules & Alerts**, select the rule, then **Change Rule > Edit Rule Settings**. The check box is in the list of actions.

Classic Outlook has a trap here. Rules 6 and 7 assign a category, so they are client-side and do nothing while the app is closed, yet a server-side rule that moves mail keeps running. If classic Outlook is all you have, add the same people and words as exceptions to each rule that moves mail.

### Should you add a catch-all rule?

The consultant's last rule didn't look for a sender or a word. Whatever reached the bottom of his list without his name in the To or Cc box went to Low Priority Items. A rule like that can't tell a mass mailing from a customer who wrote to a shared address.

So wait a month. If the inbox is still full of mail that nobody sent to you in particular, add one as your very last rule, with the two exceptions from rule 4, and book ten minutes every Tuesday and Friday to read the folder. When something in there should have reached you sooner, write a rule for that sender, set it to stop, and move it to the top.

> Not sure which rule to write next? When you keep archiving one kind of mail unopened, BearlyMail offers an auto-archive rule of its own for it. Nothing changes until you approve. [Try BearlyMail free](/login)

## Run a rule on mail you already have

- **New Outlook:** under **File > Settings > Mail > Rules**, select the run icon next to the rule.
- **Classic Outlook:** choose **File > Manage Rules & Alerts > Run Rules Now**, check the rules you want, pick the folder and select **Run Now**.
- **Outlook for Mac:** select the three dots next to the rule, then **Run rule now**.
- **Outlook on the web and Outlook.com:** look for a [**Run this rule now in Inbox**](https://support.microsoft.com/en-us/outlook/officeweb/organize-your-inbox) check box while you create the rule. If it is missing, use [Archive, Move to or Sweep](https://support.microsoft.com/en-us/outlook/organize-your-inbox-with-archive-sweep-and-other-tools-in-outlook-on-the-web).

Do not run rule 9 on old mail, or your colleague will get every past request at once. A big backlog needs [faster tools](/blog/clean-up-outlook/).

## Look for a rule you didn't write

Thieves like rules too. In November 2020 the [FBI warned](https://www.ic3.gov/CSA/2020/201204.pdf) that criminals were adding forwarding rules to other people's web-based email to hide what they were doing. At one manufacturing company, a rule sent them every email containing "bank", "payment", "invoice", "wire" or "check". At a US medical equipment company, rules like that were one part of a fraud that took $175,000. Rules set in webmail often didn't show up in the desktop program, so administrators could miss them.

Four times a year, open **Settings > Mail > Rules** in a browser and read the whole list, even if you use classic Outlook. If something there forwards or redirects mail and you didn't write it, tell IT the same day, before you delete it. The FBI also advised companies to prohibit automatic forwarding to outside addresses.

## Where rules stop helping

Rules match patterns: a sender, a word, a recipient line. Cold sales email gets past them, because each message comes from a new address with new wording. They also cannot tell that a short note from a stranger is the most important thing you will receive today. When the decision depends on what a message says, use [an AI step that picks a label](/blog/ai-email-workflow-automation/), or decide yourself with a routine such as [email triage](/blog/email-triage/).

Rules also hide mail. Every folder a rule fills is a folder you have to remember to open, and the consultant could leave his for a week or more. Keep to three or four, and put the checks on your calendar: daily for Notifications, weekly for Receipts.

## Other limits

- **Size.** In Exchange Online, your enabled rules share [256 KB](https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/outlook-on-the-web/increase-the-space-used-by-inbox-rules). Shorter names and fewer conditions save space.
- **Moving to new Outlook.** A client-side rule from classic Outlook may show "This rule can't be edited or viewed" in new Outlook or on the web. Make it again there. New Outlook cannot import or export rules.
- **Missed alerts.** In classic Outlook, you may get no desktop alert for mail that a rule moves out of the inbox. [Outlook Notifications](/blog/outlook-notifications/) covers the alert settings.

## Make one rule in the next five minutes

The consultant had 32 rules. You need one today. Create a Reading folder, right-click the last newsletter in your inbox and make the rule. Do the same for two more senders, then stop. Tomorrow, add rules 7 and 6 and move them to the top. At the end of the week, open each folder and look for anything that should have stayed in the inbox. After that, write a new rule only when you catch yourself filing the same kind of mail by hand for the third time.

For jobs that rules cannot do, see these [Outlook email management tips](/blog/outlook-email-management-tips/). The [full setup for a work inbox](/blog/how-to-organize-outlook-inbox/) adds folders and a daily routine, and more guides are in the [Outlook category](/blog/category/outlook/).

## How BearlyMail helps with the mail no rule can match

If you can describe an email in advance, an Outlook rule is the better tool. It does the same thing every time, it costs nothing extra, and most rules keep working while your computer is off. BearlyMail is for the mail you can't describe in advance. It's our own product, an email client that runs in your browser on top of Microsoft 365, Gmail or Google Workspace, or Zoho Mail. On a work account, find out first whether you're allowed to connect it.

The consultant's rules did three jobs, and BearlyMail does them like this.

**Filing.** When you connect a mailbox, it reads up to 500 recent emails and suggests categories based on what you receive. New mail is sorted by what it says, so a vendor you signed up with yesterday can land under Newsletters without a rule. Where you want a say in it, describe the category yourself, such as "Clients - anyone writing from acme.com". And where you want to be certain about a whole domain, keep the rule in Outlook.

**Protecting.** Each email gets a priority score for how urgent it is and how closely it relates to the projects you have described. Put the people from rule 6 on your VIP list and they score higher. Email that scores 75 or more is there within minutes. Click a score you disagree with, and you can see what went into it and put it right.

**Sweeping.** Mail that can wait has no folder of its own to be forgotten in. It is held and then delivered two, three or four times a day, at 9:00 and 2:30 for example. Until then you can still find it in Outlook.

It isn't a place to edit your Outlook rules, so let one of the two look after each kind of mail: if rule 1 already moves a newsletter to Reading, leave that rule alone. It has no undo send either, and rule 10 only covers what you send from classic Outlook.

You can use it for 7 days without giving a card number. Then it's $5 a month for Starter, or nothing if AI on 100 emails a month is enough for you.

[Try BearlyMail free](/login)

## Sources

- Microsoft Support. [Manage email messages by using rules in Outlook](https://support.microsoft.com/en-us/outlook/mail/manage-email-messages-by-using-rules-in-outlook).
- Microsoft Support. [Edit or fix a broken rule in Outlook](https://support.microsoft.com/en-us/outlook/mail/edit-or-fix-a-broken-rule-in-outlook).
- Microsoft Support. [Stop processing more rules in Outlook](https://support.microsoft.com/en-us/outlook/mail/stop-processing-more-rules-in-outlook).
- Microsoft Support. [Best practices for Outlook](https://support.microsoft.com/en-us/outlook/best-practices-for-outlook).
- Microsoft Support. [Create a rule in Outlook for Mac](https://support.microsoft.com/en-us/outlook/create-a-rule-in-outlook-for-mac).
- Microsoft Support. [Create, view, update, and delete Outlook rules with Microsoft Copilot](https://support.microsoft.com/en-us/outlook/create-and-view-outlook-rules-with-microsoft-365-copilot).
- Microsoft Support. [Delay or schedule sending email messages in Outlook](https://support.microsoft.com/en-us/outlook/mail/delay-or-schedule-sending-email-messages-in-outlook).
- Microsoft Support (2026). [Feature comparison between new Outlook and classic Outlook](https://support.microsoft.com/en-us/outlook/getstarted/feature-comparison-between-new-outlook-and-classic-outlook).
- Microsoft Support. [Organize your inbox](https://support.microsoft.com/en-us/outlook/officeweb/organize-your-inbox).
- Microsoft Support. [Organize your inbox with Archive, Sweep, and other tools in Outlook on the web](https://support.microsoft.com/en-us/outlook/organize-your-inbox-with-archive-sweep-and-other-tools-in-outlook-on-the-web).
- Microsoft Learn. [Modify the space used by Inbox rules in Exchange Online](https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/outlook-on-the-web/increase-the-space-used-by-inbox-rules).
- Microsoft Learn (2026). [Exchange Online limits](https://learn.microsoft.com/en-us/office365/servicedescriptions/exchange-online-service-description/exchange-online-limits).
- A Microsoft consultant, writing as jjameson (2010). [Managing Email Effectively](https://learn.microsoft.com/en-nz/archive/blogs/jjameson/managing-email-effectively). Microsoft Learn, archived blog.
- FBI (2020). [Cyber Criminals Exploit Email Rule Vulnerability](https://www.ic3.gov/CSA/2020/201204.pdf). Private Industry Notification 20201125-001.
- GitHub Docs. [Email notification headers](https://docs.github.com/en/subscriptions-and-notifications/reference/email-notification-headers).
