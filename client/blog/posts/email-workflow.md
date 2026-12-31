---
title: "How to Build an Email Workflow That Runs on Autopilot"
description: "Build an email workflow in five stages: capture, triage, act, wait, archive. See what to automate at each stage in Gmail and Outlook, with examples."
date: 2026-12-25
category: inbox-systems
keyword: email workflow
keywords: [email workflow management, best email workflow, email workflow examples, automate email workflow]
imageAlt: "A red and yellow railway switch lever beside rusty tracks"
takeaways:
  - "An email workflow has five stages: capture, triage, act, wait, archive. Every message should be in exactly one of them."
  - "Capture and archive can run almost entirely on rules. Triage can be partly automated. Acting still needs you."
  - "When you don't know how to handle an email, find out who does. Naming the person is a first step you can take in a minute."
  - "Automate a step only after you have done it by hand the same way at least five times."
  - "Outlook rules that need classic Outlook features only run while classic Outlook is open. Server-side rules run all the time."
  - "Check what your rules moved once a week. A wrong rule fails silently."
faq:
  - q: "What is an email workflow?"
    a: "It is the fixed path a message follows from arrival to archive. A simple version has five stages: capture, triage, act, wait and archive. The term is also used in marketing for automated campaign sequences sent to customers. This article is about the personal kind, meaning how you handle the email you receive."
  - q: "What is the best email workflow?"
    a: "The one with the fewest stages you will keep using. A good first version has set times for checking mail, one quick sorting pass, a single action list, a single waiting list and one archive. Add a stage only when you can name the messages that keep falling through the current ones."
  - q: "Can I fully automate my email?"
    a: "No, and it is risky to try. Rules handle predictable mail well, such as receipts, newsletters and system notifications. They cannot tell whether a new situation matters. Automate the sorting and storing of routine mail, keep the decisions and the sending of replies in your own hands, and review what the rules moved every week."
  - q: "Which part of my email should I automate first?"
    a: "Mail that arrives in a predictable form and can wait a day: newsletters, receipts and routine alerts from tools. Make one rule for the noisiest sender, look at what it catches for a week, then add the next. Leave out anything that can carry a deadline, a meeting change, a complaint or a problem with a payment."
  - q: "How many filters or rules should I have?"
    a: "Start with three to five and add one when the same manual step annoys you repeatedly. There is no ideal number. What matters is that you can remember what each rule does. If you find mail in a folder and cannot say how it got there, you have too many."
---

An email workflow is the fixed path every message takes from arriving to being archived. A good one has five stages: capture, triage, act, wait and archive. The first and last can run almost entirely on rules you set once. The middle three can be sped up, though the deciding stays with you. "Autopilot" here means rules deal with the routine mail and you deal with the rest.

If you only have five minutes, build one rule for your noisiest sender, such as a project tool or a newsletter, using the steps in stage 1. Everything after that can be added one piece at a time.

Marketers use the same term for a series of automatic emails to customers. This article is about the mail that lands on you.

## The job that sat in the dispatch inbox

A dispatcher opens an email about a hard job and has no idea how to arrange it. At McRae's Environmental Services, that no longer matters.

It used to. Six people in the dispatch office shared one Outlook inbox, for a fleet of more than 100 hydrovac and excavation trucks in Western Canada. The quick emails got cleared, and a complicated job could be left sitting. If a request was missed altogether, a truck might never go out on work that somebody was paying for.

Then Kyle Goff, who works in operations, found a tool that let them assign the email itself to a person. An invoice question now goes to the colleague in finance, and a request for a video inspection goes to Goff. Whoever sees a hard job first only has to know who can do it.

(We have this from [a customer story](https://missiveapp.com/customers/mcrae-s-environmental-services) by Missive, the company that sells the tool. It covers little more than the first month, so take it as an idea to try and not as proof, or as praise for the tool. In your own inbox, the forward button is enough.)

That is what a workflow is for. It swaps a big question, "how do I get this done?", for a small one that you can answer on the spot. Each of the five stages below asks one.

## The five stages of an email workflow

| Stage | The question it answers | Where mail sits | How much can be automated |
| --- | --- | --- | --- |
| 1. Capture | Does this need to reach my inbox? | Arriving | Most of it |
| 2. Triage | What does this need from me? | Inbox | Some sorting, no decisions |
| 3. Act | What is the reply or the task? | Action list | Little, but it can be faster |
| 4. Wait | Has the other person come back? | Waiting list | Reminders |
| 5. Archive | Can I find it again? | Archive | Nearly all of it |

The rule that holds it together: **every message is in one stage at a time.** In a messy inbox all five stages sit in one pile, and you reread everything because nothing tells you which stage a message has reached.

If you would rather choose a method first, see [how to choose an email management system](/blog/email-management-system/). The five stages work with most of them.

### One client request, start to finish

Picture a consultant whose client asks for a change to a report. The last column shows what was set up once, before the message arrived.

| Stage | What happens | Set up once |
| --- | --- | --- |
| Capture | The message arrives already labeled Clients | A filter or rule on the client's domain, in Gmail `from:(*@example.com)` |
| Triage | At 10 a.m. the consultant reads it: about an hour of work | Two sorting times in the calendar |
| Act | The reply says "Got it, you will have this by Thursday", and the job goes on the action list | A template for the reply, and one list |
| Wait | On Thursday the new version goes out, and the thread is labeled Waiting | The Waiting label |
| Archive | The client approves. One click sends the thank-you and archives the thread | The Send & Archive button in Gmail |

Only two things needed thought: how long the work would take and which day to promise. If most of your mail comes from clients, [email management for freelancers](/blog/email-management-for-freelancers/) has a sample day and reply templates for it.

## Stage 1: Capture. Keep routine mail out of the inbox

The cheapest email to process is one that never reaches your inbox. Look at your last 50 messages and mark the ones you did not need to see on arrival. Expect a few groups to keep coming up: newsletters, receipts, "Accepted" replies to meeting invitations, and alerts from tools.

**In Gmail,** build a filter from an example:

1. Check the box next to a message.
2. Click "More", then "Filter messages like these".
3. Adjust the criteria and click "Create filter".
4. Choose "Skip the Inbox (Archive it)" and "Apply the label", then create it.

These steps are for Gmail on a computer ([Gmail Help](https://support.google.com/mail/answer/6579?hl=en)).

**In new Outlook,** right-click a message, hover over "Rules", select "Create rule" and choose a folder. "More options" lets you add conditions and exceptions ([Microsoft Support](https://support.microsoft.com/en-us/outlook/mail/manage-email-messages-by-using-rules-in-outlook)). One limit to know: if you read a Gmail account in new Outlook, its rules do not cover that account, so build the filter in Gmail. For ready-made recipes, see [12 Gmail filters](/blog/best-gmail-filters/) and [10 Outlook rules](/blog/best-outlook-rules/).

For mail you never read at all, unsubscribing beats filtering.

## Stage 2: Triage. Sort at set times

Triage is a fast pass over what is left, done at times you choose. Each message gets one of four outcomes: delete or archive, answer now because it is quick, move to Action, or move to Waiting. The full routine is in [email triage](/blog/email-triage/).

You can speed up the pass without automating the decision:

- **Let the app pre-sort.** Gmail's Priority Inbox puts important and unread mail in its own section, and Outlook's Focused Inbox splits likely important mail from the rest.
- **Use one-click bundles.** Outlook Quick Steps apply several actions at once, for example move to a folder and mark as read. In new Outlook, go to the Home tab, open the drop-down next to "Quick steps" and select "Create new quick step". Give it a shortcut, Ctrl+Shift+1 to 9, if you want one ([Microsoft Support](https://support.microsoft.com/en-us/outlook/mail/automate-common-or-repetitive-tasks-with-quick-steps-in-outlook)). There is no undo for a Quick Step, so try a new one on a message you do not care about.
- **Use the keyboard.** In Gmail, turn on keyboard shortcuts in settings, then `e` archives, `l` opens the label menu and `r` replies ([Gmail Help](https://support.google.com/mail/answer/6594?hl=en)).

Between sessions, close the tab and turn off alerts, so that new mail waits for the next pass. If a boss or client sometimes needs you within the hour, agree on a phone call or a chat message for that.

### When you open it and don't know where to start

Do what the McRae's dispatchers do, and look for the person instead of the solution. Forward the email with a question that gets you an answer either way:

> Tom, I think this one is yours. Harrow Homes wants its site surveyed before March 6. Can you take it from here? If not, who should have it?

The last sentence does the work. You'll get a yes or a name, and both of them move the email along. Then put the thread in Waiting.

If the job turns out to be yours, write down the first move and nothing more. "Ask Harrow for the site plan" is a step you can take today. "Sort out the survey" is how it ends up sitting there for a week.

If several of you answer the same address, a forward isn't enough, because two people can start on the same job. Look for software in which an email can have an owner. [Our comparison](/blog/best-email-management-software/) starts with that difference.

## Stage 3: Act. Make the common replies cheap

This stage is your work, so automation can only trim the edges.

1. **Templates.** If you have typed the same answer three times, save it. Both Gmail and Outlook have templates. Gmail's work on a computer only, and you have to turn them on under Settings, "See all settings", "Advanced" ([Gmail Help](https://support.google.com/mail/answer/14864208?hl=en)). To find your first one, scan your last 30 sent emails for a sentence that keeps coming back, or borrow from our [templates for common replies](/blog/email-templates-for-common-replies/), which also has the steps for Outlook.
2. **A single action list.** One label, one folder or one task app. If you are torn between them, [turning emails into tasks](/blog/email-to-do-list/) compares them.
3. **Send and archive together.** Gmail can show a "Send & Archive" button: Settings, "See all settings", then the "Send and Archive" section ([Google Workspace Learning Center](https://support.google.com/a/users/answer/9282734?hl=en)). One click finishes the reply and moves the thread to stage 5.

Jeremy Nagel, who founded BearlyMail, learned the case for templates from a suitcase:

> "My default approach to packing is to tell myself 'it won't take long. I'll do it the night before'. The result is that I get busy the night before and end up frantically packing 15 minutes before I have to leave. The great thing about making a packing list well in advance is it takes some effort upfront but I can re-use it (with slight modifications) for every subsequent trip."
>
> Jeremy Nagel, Founder of BearlyMail

A saved reply is a packing list for an email. Write the first one on a quiet afternoon, so that it's there on the day you have 15 minutes and eleven people waiting.

Be careful about automatic replies. A canned message triggered by a rule goes out whether or not it fits. Drafts that wait for your approval are a safer use of automation.

## Stage 4: Wait. Let reminders do the remembering

A thread enters this stage when the next move belongs to someone else. It leaves when they reply or when you chase them.

- **Label it when you send it.** Create a Waiting label or folder and make applying it part of sending. In Gmail you can do that while you write, under "More options", then "Label" ([Gmail Help](https://support.google.com/mail/answer/118708?hl=en)).
- **Turn on Gmail's Nudges.** Under Settings, "See all settings", "General", the option "Suggest emails to follow up on" brings back sent emails that may need a chase ([Gmail Help](https://support.google.com/mail/answer/6585?hl=en&co=GENIE.Platform%3DDesktop)). Conversation view has to be on. Gmail decides which emails to show, so keep your own Waiting list as well.
- **Snooze with a date.** Snoozing your own sent thread to Thursday is a simple reminder to check on Thursday. Snooze exists in Gmail and new Outlook, and is not supported in classic Outlook ([Microsoft Support](https://support.microsoft.com/en-us/outlook/getstarted/feature-comparison-between-new-outlook-and-classic-outlook)).

More methods are in [how to track emails you're waiting on](/blog/track-emails-waiting-for-reply/).

## Stage 5: Archive. One place, found by search

Archiving should take one key and no thought. You do not need a tree of 40 folders to find things again. [The research on folders and search](/blog/email-folders-vs-search/) suggests that elaborate filing does not help.

If you do need labels, for shared projects, compliance or records you must keep, let a rule apply them at stage 1, when the criteria are clear, and not by hand at the end. A signed contract or a written approval should also go to the shared drive, where a colleague can find it.

> Filters need a fixed rule, and plenty of mail does not follow one. BearlyMail reads each email, scores it and sorts it into categories learned from your own inbox. [Try BearlyMail free](/login)

## Two more email workflow examples

### Invoices and receipts

| Stage | What happens | By whom |
| --- | --- | --- |
| Capture | A filter labels mail from known billing senders "Money" and skips the inbox | Filter |
| Triage | On Friday you open the label and pick out anything unpaid | You |
| Act | Pay or query it | You |
| Wait | Only for disputed invoices | You |
| Archive | Already archived by the filter | Filter |

Only filter senders whose timing you know. An invoice from a new supplier should reach your inbox, and so should anything that says "overdue" or "payment failed", because Friday may be too late. In Gmail, adding `-overdue` to the filter's search [leaves out mail with that word](https://support.google.com/mail/answer/7190?hl=en). In Outlook, add an exception to the rule.

### Alerts from GitHub, Jira and other tools

| Stage | What happens | By whom |
| --- | --- | --- |
| Capture | A rule moves routine alerts to one folder; alerts that mention you by name stay in the inbox | Rule with an exception |
| Triage | Skim the folder once a day by subject line | You |
| Act, wait | Rarely needed | You, if at all |
| Archive | Delete or archive the lot after the skim | You |

There is a GitHub filter to copy, and a list of the Jira settings that stop mail at the source, in [email for engineering managers](/blog/engineering-manager-email/).

## Where automated workflows go wrong

- **Rules that hide important mail.** A filter on the word "invoice" will also catch "I never received your invoice". Filter by sender first and by keyword only when you must.
- **Rules that only run sometimes.** In classic Outlook, some conditions and actions make a rule client-side, such as looking for words in the body, marking mail as read or playing a sound. Those rules wait until you sign in to classic Outlook. New Outlook and Outlook on the web make server-side rules only, which run whether or not you are signed in ([Microsoft Support](https://support.microsoft.com/en-us/outlook/mail/edit-or-fix-a-broken-rule-in-outlook)).
- **Automating before you have a habit.** If you have not done the step by hand at least five times in the same way, you do not know the rule yet.
- **Never checking.** Take five minutes on Friday to skim everything your rules moved. Fix or delete any rule that caught something it should not have.
- **A week that breaks it.** After a trip or a launch, everything is back in stage 1. Leave the rules alone and answer nothing yet. Make one triage pass from the newest message to the oldest, and send threads that finished without you straight to stage 5. [Email after a vacation](/blog/email-after-vacation/) has the first morning planned out.

If the volume itself is the problem, no workflow will fix it. Look at what you subscribe to, and at [how your team uses cc and reply all](/blog/team-email-norms/).

## Build the first version today

Give it 20 minutes and stop there:

1. Create two labels or folders: Action and Waiting.
2. Make three rules, one each for your noisiest newsletter, receipt sender and tool alert.
3. Turn on one accelerator: Send & Archive in Gmail, or one Quick Step in Outlook.
4. Put two triage times and a Friday rule check on your calendar.

Run it for two weeks before adding anything. When a manual step starts to annoy you, automate that one next. Rules based on fixed criteria have a ceiling, and [AI email workflow automation](/blog/ai-email-workflow-automation/) covers what lies beyond it. The other methods on this blog are collected under [inbox systems](/blog/category/inbox-systems/).

## How BearlyMail handles the five stages of your workflow

BearlyMail is our own product. It works in a browser tab on top of your Gmail, Google Workspace or Microsoft 365 account. Here is the consultant's client request again, with the part you set up once and the part that happens every time.

**Capture.** *Once:* choose your delivery times, such as 10:00 and 3:30, and add a category with a description, such as "Clients - anyone writing from acme.com". *After that:* mail that isn't urgent is held until the next delivery and arrives grouped by category. If one group keeps getting cleared unopened, BearlyMail offers to take over the archiving. It doesn't start until you agree.

**Triage.** *Once:* during setup, tell it what you're working on and what you call urgent. *After that:* the 10:00 batch is ranked by priority score, and each email needs one decision. The client's request gets a star, which sends it to your Action list.

**Act.** Open the thread and press Reply, and there is a suggested answer. If it isn't what you'd say, type "tell her she'll have it by Thursday", press Generate and edit the result. Tick "I still need to take action" before you send. She gets her answer, and the hour of work stays on your list.

**Wait.** On Thursday the new version goes out with "Expect a reply within" set to 3 days, and you stop seeing the thread. The client's answer brings it back in front of you. Silence puts it in Follow Up, where you can see how long it has been. Press Reply there for a drafted nudge.

**Archive.** Press E, then Y. The thread is archived in your mailbox too, and in March you can still search for it by the client's name or a word from the subject.

For a rule we haven't thought of, there is a Workflows page in the settings: when an email matches, archive it or send a set reply. Go gently with the second kind. It sends without showing you a draft, about a minute after the email arrives.

Two gaps to know about. There are no saved templates, so keep your packing lists in a notes file. And there is no shared inbox and no way to assign an email to a colleague, so an office like McRae's needs a different sort of tool.

The trial lasts 7 days and asks for no card. After that it's $5 a month, or $15 if more than 3,000 emails a month reach you.

[Try BearlyMail free](/login)

## Sources

- Missive (n.d.). [How a six-person dispatch team handles 600 emails a day](https://missiveapp.com/customers/mcrae-s-environmental-services). A customer story by the software vendor.
- Google (n.d.). [Create rules to filter your emails](https://support.google.com/mail/answer/6579?hl=en). Gmail Help.
- Google (n.d.). [Keyboard shortcuts for Gmail](https://support.google.com/mail/answer/6594?hl=en). Gmail Help.
- Google (n.d.). [Create & manage labels in Gmail](https://support.google.com/mail/answer/118708?hl=en). Gmail Help.
- Google (n.d.). [Refine searches in Gmail](https://support.google.com/mail/answer/7190?hl=en). Gmail Help.
- Google (n.d.). [Create a template in Gmail](https://support.google.com/mail/answer/14864208?hl=en). Gmail Help.
- Google (n.d.). [Tips to optimize your Gmail inbox](https://support.google.com/a/users/answer/9282734?hl=en). Google Workspace Learning Center.
- Google (n.d.). [Reply to messages in Gmail](https://support.google.com/mail/answer/6585?hl=en&co=GENIE.Platform%3DDesktop) (Nudges). Gmail Help.
- Microsoft (n.d.). [Manage email messages by using rules in Outlook](https://support.microsoft.com/en-us/outlook/mail/manage-email-messages-by-using-rules-in-outlook). Microsoft Support.
- Microsoft (n.d.). [Edit or fix a broken rule in Outlook](https://support.microsoft.com/en-us/outlook/mail/edit-or-fix-a-broken-rule-in-outlook). Microsoft Support.
- Microsoft (n.d.). [Automate common or repetitive tasks with Quick Steps in Outlook](https://support.microsoft.com/en-us/outlook/mail/automate-common-or-repetitive-tasks-with-quick-steps-in-outlook). Microsoft Support.
- Microsoft (n.d.). [Feature comparison between new Outlook and classic Outlook](https://support.microsoft.com/en-us/outlook/getstarted/feature-comparison-between-new-outlook-and-classic-outlook). Microsoft Support.
