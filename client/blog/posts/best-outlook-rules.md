---
title: "10 Outlook Rules That Keep Your Inbox Clear"
description: "The best Outlook rules to set up today: ten recipes with conditions and actions, plus which ones keep running when your computer is off."
date: 2026-12-25
category: outlook
keyword: best outlook rules
keywords: [best outlook rules for productivity, outlook rules to set up, outlook server side rules, do outlook rules run when computer is off]
imageAlt: "Row of seven numbered mailboxes on a wooden stand in front of a pale green wall"
takeaways:
  - "The best Outlook rules handle predictable mail: newsletters, tool notifications, CC-only threads and receipts."
  - "Server-side rules run even when your computer is off. Client-side rules, found only in classic Outlook, wait until classic Outlook is open."
  - "New Outlook, Outlook on the web and Outlook.com support server-side rules only."
  - "Exchange Online limits rules by total size (256 KB for all enabled rules), with no fixed maximum number."
  - "Rule order matters. Put specific rules above general ones and check the Stop processing more rules setting."
faq:
  - q: "Do Outlook rules run when my computer is off?"
    a: "Server-side rules do. They run on the Exchange server whether or not you are signed in to Outlook. Client-side rules do not: they wait until you open classic Outlook for Windows with the account that created them. New Outlook, Outlook on the web and Outlook.com only create server-side rules, so their rules always run."
  - q: "What is the difference between server-side and client-side rules in Outlook?"
    a: "A server-side rule uses only conditions and actions the mail server can handle, such as moving mail from a sender to a server folder. A client-side rule includes at least one step that needs the Outlook app, such as playing a sound or printing. Only classic Outlook for Windows supports both kinds."
  - q: "How many rules can I have in Outlook?"
    a: "For Exchange Online work and school mailboxes there is no maximum number. The limit is size: all enabled rules together can use up to 256 KB. Long rule names and many conditions use more space. Disabled rules do not count. Microsoft's documentation does not state an equivalent figure for personal Outlook.com mailboxes."
  - q: "Can I run an Outlook rule on emails I already have?"
    a: "In new Outlook, open the Rules settings and select the run icon next to the rule. In classic Outlook, use Run Rules Now under Manage Rules & Alerts. Outlook.com cannot currently run a rule on existing messages, so Microsoft suggests Archive, Move to and Sweep for mail that has already arrived."
  - q: "Why is my Outlook rule not working?"
    a: "Common causes are a client-side rule while classic Outlook is closed, a rule higher in the list that stops later rules from running, a rule that points to a folder stored only on your device, or a third-party account such as Gmail in new Outlook, which does not support Outlook rules."
quote: "Automation can be a trap. Some jobs take a few seconds by hand and are horribly fiddly to automate. If your email rule is on its third exception, it was probably one of those jobs. Just file the email."
cta:
  heading: "For the mail no rule can describe"
  text: "BearlyMail works on top of your Microsoft 365 or Outlook account. It sorts mail into categories it learns from what you receive, so you do not have to write a condition for every new kind of message."
  inline: "Rules need a sender or a word to match. BearlyMail gives every email a priority score from 0 to 100, whether or not you saw it coming, and lets anything at 75 or above through immediately."
---

The best Outlook rules deal with mail you could sort without reading it. If you set up only three, send newsletters to a Reading folder, tool notifications to a Notifications folder, and mail you are only copied on to a CC folder. All three can run on the mail server, so they keep working when your computer is off.

Those and seven more recipes are below. First, the distinction that explains most "why did my rule not run?" complaints.

## Server-side vs client-side: do Outlook rules run when the computer is off?

According to [Microsoft's page on fixing rules](https://support.microsoft.com/en-us/outlook/mail/edit-or-fix-a-broken-rule-in-outlook):

- **Server-side rules** use only conditions and actions that the Exchange server can handle. They run whether or not you are signed in to Outlook on your computer. Your phone receives mail already sorted.
- **Client-side rules** include at least one condition or action that needs an Outlook feature. They do not run until you sign in to classic Outlook for Windows with the account used to create the rule.

Which kind you get depends on the app:

| App | Server-side rules | Client-side rules |
| --- | --- | --- |
| Classic Outlook for Windows | Yes | Yes |
| New Outlook for Windows | Yes | No |
| Outlook on the web / Outlook.com | Yes | No |
| Outlook for Mac | Yes | No |

In classic Outlook, some choices turn a rule into a client-side one. Microsoft's examples of actions that do this include: assign it to a category, permanently delete it, flag for follow up at this time, mark it as read, play a sound, print it, and display a desktop alert. Its examples of conditions include specific words in the subject, in the body, in the message header, or in the sender's or recipient's address. Classic Outlook warns you during setup that "certain rules will only run when Outlook is on". If you see that warning, the rule will not be sorting the mail on your phone overnight.

One more constraint: a server-side rule can move mail only to a folder that exists on the server, not one stored only on your device.

## How to create a rule in each version of Outlook

All steps are from Microsoft's [rules help page](https://support.microsoft.com/en-us/outlook/mail/manage-email-messages-by-using-rules-in-outlook).

**New Outlook for Windows.** Right-click a message, hover over **Rules**, select **Create rule**, choose a folder and select **OK**. For anything beyond "move this sender to a folder", select **More options**. To manage rules later, go to **File > Settings**, then **Mail > Rules**.

**Classic Outlook for Windows.** Right-click a message and select **Rules > Create Rule**. For a rule from scratch, select **File > Manage Rules & Alerts > New Rule** and follow the wizard.

**Outlook on the web (work or school).** Go to **Settings > Mail > Rules**, select **Add new rule**, name it, then choose a condition and an action.

**Outlook.com.** Right-click a message, select **Rule**, then **Create rule**. For a completely new rule, use **Settings > Mail > Rules** and **Add new rule**.

**Outlook for Mac.** On the **Outlook** menu select **Settings**, then **Rules**, then **+Add Rule**. Mac creates server rules only.

**Phones.** Microsoft's older client comparison lists rule creation as unavailable in the mobile apps. If your account has Copilot chat in Outlook, Microsoft says you can [ask Copilot to create or change rules](https://support.microsoft.com/en-us/outlook/create-and-view-outlook-rules-with-microsoft-365-copilot) in plain language, including on mobile. Otherwise use a computer.

## 10 Outlook rules to set up

Every recipe gives a condition and an action in plain words, because the exact labels differ slightly between versions. Create the destination folders first.

### 1. Newsletters go to a Reading folder

- **Condition:** from a newsletter's sender address.
- **Action:** move to "Reading".

Right-click one issue of each newsletter and use **Create rule**. If you have not opened the last three issues, unsubscribe instead. See [The Best Way to Unsubscribe From Emails](/blog/how-to-unsubscribe-from-emails/).

### 2. Tool notifications go to a Notifications folder

- **Condition:** from the system address of your ticketing, project, HR or build tool.
- **Action:** move to "Notifications".

Check this folder once or twice a day. Leave out any alert you would have to act on within the hour, such as an outage warning. That one belongs in the inbox.

### 3. CC-only mail goes to a CC folder

- **Condition:** I'm not on the To line.
- **Action:** move to "CC".
- **Exception:** from your manager, or from clients.

Microsoft lists "I'm not on the To line" as available in both classic and new Outlook. One side effect: mail sent to a group address does not have your name on the To line either, so it may land here too. If a team list matters, add it as an exception.

### 4. Mail from your manager gets a category

- **Condition:** from your manager (add key clients if you like).
- **Action:** categorize, for example a red "VIP" category.

In new Outlook and on the web this runs on the server. In classic Outlook, assigning a category is one of Microsoft's examples of a client-side action, so the color appears only once classic Outlook is running. The mail still arrives either way. For a full color scheme, see [Outlook Categories and Flags](/blog/outlook-categories-and-flags/).

### 5. Receipts and invoices go to a Receipts folder

- **Condition:** subject includes "receipt", "invoice" or "order confirmation".
- **Action:** move to "Receipts".
- **Exception:** from colleagues, if they send you invoices to approve.

Subject-word rules catch more than you intend ("Can you check this invoice?" is a request, not a receipt), so review the folder for a week before trusting it. In classic Outlook, "with specific words in the subject" is on Microsoft's list of client-side conditions. If you want this rule to run with the computer off, create it in new Outlook or on the web, or match on sender instead.

### 6. Mail to a team alias goes to its own folder

- **Condition:** sent to a specific group address, such as a department list.
- **Action:** move to a folder named after the list.

This separates "sent to everyone" from "sent to me". In classic Outlook, matching words in the recipient's address is one of Microsoft's client-side examples, so prefer the option that picks the group from the address book.

### 7. Attachments from a known sender go to a Documents folder

- **Condition:** from a specific sender, and has attachment.
- **Action:** move to "Documents", or copy there so the original stays in the inbox.

Useful for a weekly report or a supplier's statements. Both **Has attachment** and **Copy** are available in classic and new Outlook.

### 8. A sender you cannot unsubscribe from is deleted

- **Condition:** from that sender.
- **Action:** delete.

Delete sends mail to Deleted Items, so mistakes are recoverable for a while. Avoid the "permanently delete" action: in classic Outlook it is a client-side action, and it removes the safety net.

### 9. One kind of request is forwarded to the right person

- **Condition:** subject includes a specific phrase, for example "invoice query", or sent to a role address you look after.
- **Action:** forward to the colleague who handles it.

The subject-word caution from recipe 5 applies here too, and so do two limits. Exchange Online lets rules [redirect, forward or auto-reply to a message only once](https://learn.microsoft.com/en-us/office365/servicedescriptions/exchange-online-service-description/exchange-online-limits), so a chain of forwarding rules across mailboxes will drop the message at the second hop. And check your organization's policy before forwarding work mail anywhere outside it. For anything broader than one category of mail, read [How to Delegate Your Email](/blog/how-to-delegate-email/).

### 10. Everything you send waits a few minutes (classic Outlook)

- **Rule type:** **Apply rule on messages I send**, created from a blank rule under **File > Manage Rules & Alerts > New Rule**.
- **Action:** defer delivery by a number of minutes.

[Microsoft's steps](https://support.microsoft.com/en-us/outlook/mail/delay-or-schedule-sending-email-messages-in-outlook) allow up to 120 minutes. Messages wait in the Outbox, which gives you time to catch a missing attachment. This action is not supported in new Outlook, where Microsoft's comparison table lists Undo send as available.

<!-- quote -->

## Rule order and "Stop processing more rules"

Rules apply in the order listed. With **Stop processing more rules** on, only the first matching rule acts on a message. In Outlook on the web and Outlook for Mac the option is on by default. In new Outlook and Outlook.com you tick it yourself.

A sensible order:

1. VIP rules (manager, clients), with **Stop processing more rules** on so that nothing below moves that mail.
2. Specific sender rules (newsletters, tools, receipts).
3. Broad rules (CC-only).

In classic Outlook, keep the exceptions on your CC rule even if a VIP rule sits above it. A VIP rule that assigns a category is client-side, so it cannot protect anything while Outlook is closed.

To reorder in new Outlook, open **File > Settings > Mail > Rules**, select a rule and use the up and down arrows.

## Run a rule on mail you already have

- **New Outlook:** in the Rules settings, select the run icon next to the rule.
- **Classic Outlook:** **File > Manage Rules & Alerts > Run Rules Now**, tick the rules, pick the folder and select **Run Now**.
- **Outlook.com:** not currently possible. New rules apply only to mail received after you create them. Microsoft points to Archive, Move to and Sweep for existing mail.

For a larger backlog, [How to Clean Up Your Outlook Inbox and Mailbox](/blog/clean-up-outlook/) covers Sweep and the other bulk tools.

## Where rules stop helping

Rules match patterns: a sender, a word, a recipient line. They cannot tell that a short note from an unfamiliar address is the most important thing you will receive today. If most of your mail comes from people writing about unpredictable things, rules will clear the edges of the inbox and leave the middle untouched. That part needs a decision routine such as [email triage](/blog/email-triage/).

Rules also hide mail. Every folder a rule fills is a folder you have to remember to open, so keep to three or four destinations and put a daily two-minute check of them on your calendar.

<!-- cta -->

## Limits worth knowing

- **Size quota.** In Exchange Online, [all enabled inbox rules together are limited to 256 KB](https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/outlook-on-the-web/increase-the-space-used-by-inbox-rules). There is no maximum number, and disabled rules do not count. Shorter names and fewer conditions use less space.
- **Third-party accounts.** New Outlook does not support rules for Gmail, Yahoo or iCloud accounts. Set up filters with that provider.
- **Sweep is slower.** Sweep runs once a day, while inbox rules run as soon as mail arrives.
- **Moving rules between apps.** A client-side rule from classic Outlook shows as "This rule can't be edited or viewed" in new Outlook or on the web. Recreate it there. Rule import and export is not supported in new Outlook.
- **Missed alerts.** In classic Outlook, mail that a rule moves out of the Inbox may not trigger a desktop alert. That is usually what you want, but keep VIP senders out of your move rules. [Outlook Notifications](/blog/outlook-notifications/) covers alert settings.

## Make one rule in the next five minutes

Find the last newsletter or tool notification in your inbox. Right-click it, choose **Create rule**, and send that sender to a folder. Do the same for two more senders, then stop. Add the CC rule tomorrow, once you have decided who the exceptions are. After that, write a new rule only when you catch yourself filing the same kind of mail by hand for the third time. For how rules fit with folders, flags and a daily routine, see [How to Organize Your Outlook Inbox for Work](/blog/how-to-organize-outlook-inbox/) or browse the [Outlook category](/blog/category/outlook/).

## Sources

- Microsoft Support. [Manage email messages by using rules in Outlook](https://support.microsoft.com/en-us/outlook/mail/manage-email-messages-by-using-rules-in-outlook).
- Microsoft Support. [Edit or fix a broken rule in Outlook](https://support.microsoft.com/en-us/outlook/mail/edit-or-fix-a-broken-rule-in-outlook).
- Microsoft Support. [Create a rule in Outlook for Mac](https://support.microsoft.com/en-us/outlook/create-a-rule-in-outlook-for-mac).
- Microsoft Support. [Create and view Outlook rules with Microsoft 365 Copilot](https://support.microsoft.com/en-us/outlook/create-and-view-outlook-rules-with-microsoft-365-copilot).
- Microsoft Support. [Delay or schedule sending email messages in Outlook](https://support.microsoft.com/en-us/outlook/mail/delay-or-schedule-sending-email-messages-in-outlook).
- Microsoft Support (2026). [Feature comparison between new Outlook and classic Outlook](https://support.microsoft.com/en-us/outlook/getstarted/feature-comparison-between-new-outlook-and-classic-outlook).
- Microsoft Support. [Organize your inbox with Archive, Sweep, and other tools in Outlook on the web](https://support.microsoft.com/en-us/outlook/organize-your-inbox-with-archive-sweep-and-other-tools-in-outlook-on-the-web).
- Microsoft Learn. [Increase the space used by inbox rules](https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/outlook-on-the-web/increase-the-space-used-by-inbox-rules).
- Microsoft Learn (2026). [Exchange Online limits](https://learn.microsoft.com/en-us/office365/servicedescriptions/exchange-online-service-description/exchange-online-limits).
