---
title: "10 Outlook Rules That Keep Your Inbox Clear"
description: "The best Outlook rules to set up today: ten recipes with conditions and actions, plus which ones keep running when your computer is off."
date: 2026-12-25
category: outlook
keyword: best outlook rules
keywords: [best outlook rules for productivity, outlook rules to set up, outlook server side rules, do outlook rules run when computer is off]
imageAlt: "Row of seven numbered mailboxes on a wooden stand in front of a pale green wall"
takeaways:
  - "The best Outlook rules move predictable mail, such as newsletters, routine tool notifications and receipts, and put a color on mail you may have to answer."
  - "Keep unpaid bills, security notices and CC mail in the inbox. A category makes them stand out without hiding them."
  - "Every rule that matches a message acts on it, from the top down, until one with Stop processing more rules switched on has run. Put the rules that protect mail first."
  - "Rules made in new Outlook, on the web or on a Mac run on the mail server, even with your computer off. Some rules made in classic Outlook wait until you open the app."
  - "New Outlook does not support rules for Gmail, Yahoo or iCloud accounts."
faq:
  - q: "Do Outlook rules run when my computer is off?"
    a: "Yes, if the mail server can do everything the rule asks. That covers every rule made in new Outlook, Outlook on the web, Outlook.com or Outlook for Mac. Classic Outlook for Windows can also make client-side rules, which wait until you open the app with the account that created them. It warns you when you save one."
  - q: "What does Stop processing more rules mean in Outlook?"
    a: "It tells Outlook to ignore the rules lower in your list once this rule has acted on a message. Without it, every rule that matches will act, so one rule could color a message and the next could move it away. Switch it on for rules that protect mail, and keep those at the top."
  - q: "How many rules can I have in Outlook?"
    a: "For work and school mailboxes on Exchange Online, Microsoft sets no maximum number. The limit is size: your enabled rules can take up 256 KB in total, and long names and many conditions use that up faster. Rules you have switched off do not count. We found no published figure for personal Outlook.com mailboxes."
  - q: "Can I run an Outlook rule on emails I already have?"
    a: "In new Outlook, open File, Settings, Mail, Rules and select the run icon next to the rule. In classic Outlook, use Run Rules Now under Manage Rules & Alerts. On a Mac, open the three dots beside the rule and choose Run rule now. For Outlook.com, Microsoft suggests Archive, Move to or Sweep for mail that is already there."
  - q: "Why is my Outlook rule not working?"
    a: "Check four things. A client-side rule does nothing while classic Outlook is closed. A rule higher in the list may be set to stop the ones below it. A server-side rule cannot move mail to a folder that exists only on your computer. And new Outlook does not support rules for Gmail, Yahoo or iCloud accounts."
quote: "I ended up writing my email rules in a spreadsheet: points for certain senders, points for certain words, and more points the longer something had waited. That last one is what ordinary rules don't do. They look at a message once, as it arrives, and never notice it getting old."
cta:
  heading: "For the email no rule saw coming"
  text: "BearlyMail is an email client that works on top of Microsoft 365 and Outlook accounts. It learns categories from your own mail and sorts each new message into one, with no conditions to write. Keep the rules you trust for the senders you already know."
  inline: "A rule needs a sender or a word to match. BearlyMail scores every message from 0 to 100, including those nobody could have written a rule for, and anything at 75 or more skips the wait."
---

The best Outlook rules move the mail you could sort without opening it, and put a color on the mail you may have to answer. If you set up just three, send newsletters to a Reading folder, send routine tool notifications to a Notifications folder, and color the mail you are only copied on. The inbox gets shorter, and a question somebody asked you in CC is still in it.

Nobody needs all ten recipes below, so pick the ones that match your clutter. A rule acts by itself as mail arrives. To read a message first and then file it in one click, set up a [Quick Step](/blog/outlook-quick-steps/). To mark a reply you owe, use a flag, as our guide to [Outlook categories and flags](/blog/outlook-categories-and-flags/) explains.

## The ten best Outlook rules at a glance

| Rule | What happens to the mail | Runs while classic Outlook is closed? |
| --- | --- | --- |
| 1. Newsletters | Moves to Reading | Yes |
| 2. Tool notifications | Moves to Notifications | Not with word exceptions |
| 3. Receipts | Moves to Receipts | No, because it looks for words in the subject |
| 4. Busy mailing lists | Moves to a list folder | Yes, if you pick the list from the address book |
| 5. Mail you are copied on | Gets a color, stays in the inbox | No |
| 6. Key people | Gets a color, stays in the inbox | No |
| 7. Bills and security notices | Gets a color, stays in the inbox | No |
| 8. A sender you cannot unsubscribe from | Goes to Deleted Items | Yes |
| 9. One kind of request | Is passed to a colleague | Only if you do not match words |
| 10. Everything you send | Waits a few minutes | No, and only classic Outlook has it |

The last column applies only to rules you make in classic Outlook for Windows. The next section explains why.

## Server-side vs client-side: do Outlook rules run when the computer is off?

It depends on who carries out the rule. [Microsoft's page on fixing rules](https://support.microsoft.com/en-us/outlook/mail/edit-or-fix-a-broken-rule-in-outlook) describes two kinds:

- **Server-side rules** ask only for things the mail server can do, such as moving one sender's mail to a folder. They run even when you are not signed in, so your phone receives mail already sorted.
- **Client-side rules** need Outlook itself for at least one condition or action. They wait until you open classic Outlook for Windows with the account that made them.

Only classic Outlook can make the second kind. New Outlook, the web versions and Outlook for Mac create server-side rules only.

In classic Outlook, choices like these turn a rule into a client-side one:

- **Actions:** assigning a category, flagging, marking as read, permanently deleting, playing a sound, showing a desktop alert, printing.
- **Conditions:** looking for specific words in the subject, the body or the message header, or in the sender's or recipient's address.

When you save such a rule, classic Outlook warns you that "certain rules will only run when Outlook is on". If you see that and want the rule to work overnight, make it in new Outlook or on the web.

## How to create a rule in each version of Outlook

**Check the account first.** New Outlook [does not support rules](https://support.microsoft.com/en-us/outlook/mail/manage-email-messages-by-using-rules-in-outlook) for Gmail, Yahoo or iCloud accounts. Set up filters with that provider instead. For Gmail, we have [12 filters to copy](/blog/best-gmail-filters/).

Then create the folders you need and follow the steps for your version.

**New Outlook for Windows.** Right-click a message, choose **Rules > Create rule**, pick a folder and select **OK**. For other conditions, actions or exceptions, select **More options**, fill them in and select **Save**. Your rules are listed under **File > Settings > Mail > Rules**.

**Classic Outlook for Windows.** Right-click a message, choose **Rules > Create Rule**, check a condition and an action, and select **OK**. For a rule with a category or an exception, go to **File > Manage Rules & Alerts > New Rule**, work through the wizard with **Next**, and select **Finish**.

**Outlook on the web and Outlook.com.** Open **Settings > Mail > Rules** and select **Add new rule**. Name it, choose a condition and an action, add any exceptions, and select **Save**.

**Outlook for Mac.** Choose **Outlook > Settings > Rules**, then [**+Add Rule**](https://support.microsoft.com/en-us/outlook/create-a-rule-in-outlook-for-mac). Name it, choose a condition and an action, and save it.

**Phones.** The iPhone and Android apps have no rules page, so use a computer or the web. If you have Copilot chat in Outlook, you can [ask it for a rule](https://support.microsoft.com/en-us/outlook/create-and-view-outlook-rules-with-microsoft-365-copilot) in plain language, even on a phone.

## 10 Outlook rules to set up

The labels differ a little between versions, so the recipes use plain words.

### 1. Newsletters go to a Reading folder

- **Condition:** from the newsletter's address.
- **Action:** move to "Reading".

Create this one by right-clicking an issue. First check that the address sends nothing else, because a shop may use it for bills and account notices too. If you skipped the last three issues, [unsubscribe](/blog/how-to-unsubscribe-from-emails/) instead.

### 2. Routine tool notifications go to a Notifications folder

- **Condition:** from the address your project, ticketing or build tool writes from.
- **Action:** move to "Notifications".
- **Exception:** the subject or body includes the words the tool uses when it needs you, such as "assigned to you" or "mentioned you".

Copy those words from a real notification, since each tool phrases it differently. Keep payroll, HR, sign-in and outage messages out of this rule, by sender or by adding their wording as exceptions too. Look through the folder once or twice a day.

### 3. Receipts go to a Receipts folder

- **Conditions:** from a shop or service you buy from, and the subject includes "receipt" or "order confirmation".
- **Action:** move to "Receipts".

Use both conditions. The words alone would also file a client's "Please confirm receipt", and the sender alone would file that shop's delivery problems. We left out "invoice" on purpose, because an invoice may be a bill you have not paid, and this rule would take it out of sight. Open the folder once a week, and look into any receipt for something you did not buy.

### 4. A busy mailing list gets its own folder, unless you are named

- **Condition:** sent to the list's address.
- **Action:** move to a folder named after the list.
- **Exceptions:** I'm on the To or CC line, or the message is a meeting invite.

The first exception keeps a message in the inbox when someone adds your name next to the list's. Skip this rule for any list you have to read in full, such as one that customers write to. [Microsoft's best-practices guide](https://support.microsoft.com/en-us/outlook/best-practices-for-outlook) also advises against a folder for lists you must read, for major company news and for IT downtime notices.

### 5. Mail you are only copied on gets a color

- **Condition:** I'm on the CC line.
- **Action:** categorize as "CC".

Leave this mail in the inbox and read the colored messages together once a day. A CC folder looks tidier, but people sometimes ask the person in CC a question, and in a folder you would find it late. Microsoft's guide keeps CC mail in the inbox too.

### 6. Mail from key people gets a color

- **Condition:** from your manager or one of your most important clients.
- **Action:** categorize, for example as a red "VIP", and turn on **Stop processing more rules**.

Stopping there means that no rule further down can move the message. If a dozen people are on the list, the color stops telling you anything.

### 7. Bills and security notices get a color

- **Condition:** the subject includes "invoice", "overdue", "payment failed", "security alert" or "password".
- **Action:** categorize as "Check today", and turn on **Stop processing more rules**.

This one is a guard, so put it at the top of your list. The color only means "look at this". Fake bills and fake warnings use the same words, so check the sender, and go to the company's site yourself without using a link in the email.

### 8. A sender you cannot unsubscribe from is deleted

- **Condition:** from that sender.
- **Action:** delete.

Use it only where you would throw away every message, and never for a company you have an account with, because its billing and security notices may come from the same address. The plain delete action uses Deleted Items, so you can still find a mistake for a while. Avoid "permanently delete".

### 9. One kind of request goes to the right person

- **Condition:** the subject includes a fixed phrase, such as "room booking", or the mail was sent to a role address you look after.
- **Action:** redirect to the colleague who handles it.

A [redirected message keeps the original sender](https://support.microsoft.com/en-us/outlook/mail/manage-email-messages-by-using-rules-in-outlook), so your colleague's reply goes to the person who asked. With a forwarded one, the reply comes to you. Tell your colleague about the rule, and keep your own copy.

Exchange Online lets rules [pass a message on only once](https://learn.microsoft.com/en-us/office365/servicedescriptions/exchange-online-service-description/exchange-online-limits). If your colleague has a forwarding rule too, it will not act on this mail, and nobody is told. Check your organization's policy before sending work mail outside it. For more than one kind of request, read [How to Delegate Your Email](/blog/how-to-delegate-email/).

### 10. Everything you send waits a few minutes

This works on outgoing mail, and only in classic Outlook for Windows. [Microsoft's steps](https://support.microsoft.com/en-us/outlook/mail/delay-or-schedule-sending-email-messages-in-outlook), shortened:

1. Under **File > Manage Rules & Alerts > New Rule**, select **Apply rule on messages I send**, then **Next**.
2. Leave the conditions empty, select **Next**, and answer **Yes** to cover everything you send.
3. Check **defer delivery by a number of minutes**, click the underlined **a number of**, enter 2 (the limit is 120), and select **OK**, then **Next** twice.
4. Name the rule, check **Turn on this rule** and select **Finish**.

Two minutes is enough to notice a missing attachment. The mail waits in the Outbox and only leaves while Outlook is open and online, so check that the Outbox is empty before you shut down. New Outlook cannot do this by rule, but [Microsoft's comparison](https://support.microsoft.com/en-us/outlook/getstarted/feature-comparison-between-new-outlook-and-classic-outlook) lists Undo send there.

<!-- quote -->

## Rule order and "Stop processing more rules"

Outlook works down your list from the top. Every rule that fits a message acts on it, until one with **Stop processing more rules** switched on has had its turn. The [rules below that one are then ignored](https://support.microsoft.com/en-us/outlook/mail/stop-processing-more-rules-in-outlook) for that message.

Say a shop sends you newsletters and an unpaid invoice from one address. With rule 7 at the top and set to stop, the invoice gets a color and stays in the inbox. Without the setting, rule 1 would act as well and move the invoice to Reading.

For these recipes, put rules 7 and 6 at the top, both set to stop. Then list 9, then 1, 2, 3 and 8, then 4, with the CC rule last. To move a rule, select it and use the up and down arrows.

Check the setting on every rule, because the default differs. It is on in Outlook on the web and Outlook for Mac. In classic Outlook it is on unless the rule has exceptions. In new Outlook and Outlook.com, you select it yourself. To change it:

- **New Outlook, web and Outlook.com:** under **Settings > Mail > Rules**, select **Edit** next to the rule, check **Stop processing more rules** and select **Save**.
- **Classic Outlook:** under **File > Manage Rules & Alerts**, select the rule, then **Change Rule > Edit Rule Settings**. The check box is in the list of actions.

There is a trap in classic Outlook. Rules 6 and 7 assign a category, so they are client-side and do nothing while the app is closed, yet a server-side rule that moves mail keeps running. If classic Outlook is all you have, add the same people and words as exceptions to each rule that moves mail.

## Run a rule on mail you already have

- **New Outlook:** under **File > Settings > Mail > Rules**, select the run icon next to the rule.
- **Classic Outlook:** choose **File > Manage Rules & Alerts > Run Rules Now**, check the rules you want, pick the folder and select **Run Now**.
- **Outlook for Mac:** select the three dots next to the rule, then **Run rule now**.
- **Outlook on the web and Outlook.com:** Microsoft's pages disagree. One says that Outlook.com cannot run rules on existing messages. [Another](https://support.microsoft.com/en-us/outlook/officeweb/organize-your-inbox) describes a **Run this rule now in Inbox** check box when you create a rule. If you do not see the box, use [Archive, Move to or Sweep](https://support.microsoft.com/en-us/outlook/organize-your-inbox-with-archive-sweep-and-other-tools-in-outlook-on-the-web).

Do not run rule 9 on old mail, or your colleague will get every past request at once. For a big backlog, our [Outlook clean-up guide](/blog/clean-up-outlook/) has faster tools.

## Where rules stop helping

Rules match patterns: a sender, a word, a recipient line. They cannot tell that a short note from an unfamiliar address is the most important thing you will receive today. If most of your mail comes from people writing about unpredictable things, rules will clear the edges of the inbox and leave the middle untouched. That part needs a decision routine such as [email triage](/blog/email-triage/).

Rules also hide mail. Every folder a rule fills is a folder you have to remember to open, so keep to three or four, and put the checks on your calendar: daily for Notifications, weekly for Receipts.

<!-- cta -->

## Other limits

- **Size.** In Exchange Online, all your enabled rules together can take up [256 KB](https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/outlook-on-the-web/increase-the-space-used-by-inbox-rules). There is no maximum number. Shorter names and fewer conditions save space.
- **Moving to new Outlook.** A client-side rule from classic Outlook may show "This rule can't be edited or viewed" in new Outlook or on the web. Make it again there. New Outlook cannot import or export rules.
- **Missed alerts.** In classic Outlook, you may get no desktop alert for mail that a rule moves out of the inbox. [Outlook Notifications](/blog/outlook-notifications/) covers the alert settings.

## Make one rule in the next five minutes

Create a Reading folder, right-click the last newsletter in your inbox and make the rule. Do the same for two more senders, then stop. Tomorrow, add rules 7 and 6 and move them to the top. At the end of the week, open each folder and look for anything that should have stayed in the inbox. After that, write a new rule only when you catch yourself filing the same kind of mail by hand for the third time.

For jobs that rules cannot do, see our [Outlook email management tips](/blog/outlook-email-management-tips/) on snooze, Search Folders and shortcuts. The [full setup for a work inbox](/blog/how-to-organize-outlook-inbox/) adds folders and a daily routine, and more guides are in the [Outlook category](/blog/category/outlook/).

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
