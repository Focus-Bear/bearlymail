---
title: "Email for Engineering Managers: Taming Notifications"
description: "Engineering manager email is mostly machine mail. Filter GitHub by notification reason, trim Jira, give alerts an owner and read people first."
date: 2026-12-25
category: email-at-work
keyword: engineering manager email
keywords: [engineering manager inbox, github notification email, jira email notifications, alert fatigue email]
imageAlt: "A server rack almost hidden behind a tangle of blue, white and red network cables"
takeaways:
  - "Separate mail written by people from mail written by machines before you do anything else."
  - "GitHub names the reason for each notification in a Cc address, so two filters can split review requests and mentions from the noise."
  - "Turn notifications off at the source first, and filter only what you still want a record of."
  - "Knight Capital's system sent 97 emails about an error, and nobody acted. An alert that needs a human belongs in a paging tool, with a named person on call."
  - "Answer support, candidates and your director before you know everything: say who has it and when they will hear more."
  - "Check email between meetings if that suits you, but do not push that rhythm onto the people writing code."
faq:
  - q: "How do I stop getting so many GitHub notification emails?"
    a: "In your GitHub notification settings, deselect email for repositories you only watch and keep it for conversations you take part in. On the same page, switch off emails for pull request pushes and your own updates, and limit Actions to failed runs. Then open the Watch menu on each noisy repository and pick Custom, or stop watching it. Filter whatever is left by its reason address."
  - q: "Can I filter GitHub emails by type in Gmail?"
    a: "Yes. GitHub adds a Cc address that names the reason you were notified, such as mention@noreply.github.com or subscribed@noreply.github.com. In Gmail you can search with cc: followed by that address, check the results, and turn the search into a filter that applies a label, skips the inbox or both."
  - q: "Should alerts go to an engineering manager's email?"
    a: "Only as a record. If an alert needs someone to act soon, send it to a paging tool with a named on-call person, because email gives no sign of whether anyone has picked it up. If nobody needs to act, a weekly summary is enough. A copy of every alert in your inbox mostly teaches you to ignore alerts."
  - q: "How often should an engineering manager check email?"
    a: "Two or three sessions on a normal day is a reasonable start, placed in the gaps between meetings. Give real emergencies a different channel so email never has to be watched. If you still write code, keep one half-day block a week with email closed, and tell your team how to reach you during it."
---

Engineering manager email gets manageable once you split it into two streams: messages written by people and messages written by machines. Cut machine mail at the source, filter what is left by the reason it was sent, and keep your inbox for your engineers, peers, candidates and stakeholders. Allow about an hour for the setup.

If you have five minutes, unwatch the GitHub repositories you no longer own and turn off email for pushes and your own updates.

## 97 emails before the market opened

On August 1, 2012, a router at the trading firm Knight Capital had 212 small customer orders to fill. It was running old, discontinued code. By the time the market had been open for 45 minutes, it had fired off more than four million orders. The firm ended up trading over 397 million shares, holding several billion dollars of positions it never wanted, and losing more than $460 million.

Its own system had noticed. The warnings went out before trading began: 97 automated emails to some of the staff, pointing to an error. Nobody had built them to be alerts, and according to [a law firm's summary of the case](https://www.wilmerhale.com/en/insights/client-alerts/knight-capital-settles-rule-15c3-5-violations-with-sec-agrees-to-pay-12-million), "they were generally not reviewed upon receipt." Nobody acted. In October 2013 Knight agreed to pay $12 million to settle charges brought by the Securities and Exchange Commission, which said the emails had been a chance to fix the problem.

The old code did the damage. But the warning had been there 97 times before it started. One email can be overlooked. Ninety-seven went by as well, and every one of them was machine mail. So this guide has two jobs: to clear out the automated email that means nothing, and to find a better home for the few messages that mean something.

## Why engineering manager email is mostly noise

Picture a Tuesday. You manage eight engineers across two services. Between 8 am and noon you receive:

- 31 GitHub emails: pushes to pull requests, finished CI runs, comments on threads you once replied to, three review requests
- 14 Jira emails: status changes, two assignments, one mention
- 9 monitoring alerts, seven of which cleared without anyone touching them
- 4 recruiting messages: a resume, two interview confirmations, a candidate asking about start dates
- 5 messages from people: your director, a product manager, support escalating a customer bug, and two of your engineers

Of those 63 emails, about 15 need someone to act. The candidate may have another offer on the table, and the customer is still stuck. In a list sorted by time, both of them sit between a finished CI run and a ticket that changed status. So do the two alerts that didn't clear on their own. If you had to look back at the list to find those two, you've just seen how 97 emails go unread.

Aim for this sort:

| Stream | Examples | Where it goes | When you read it |
| --- | --- | --- | --- |
| People | Your engineers, director, peers, support, candidates | Inbox | Every session |
| Aimed at you by a machine | Review requested, mentioned, assigned | Label: Dev/Action | Twice a day |
| Ambient machine mail | Pushes, state changes, watched repositories | Off, or label: Dev/FYI | Weekly skim, or never |
| Alerts | Errors, latency, failed jobs | Paging tool, ticket or weekly report | By whoever is on call |

## Turn GitHub notification email down at the source

A filter hides a message that should never have been sent, so change what gets sent first. [GitHub's notification documentation](https://docs.github.com/en/subscriptions-and-notifications/get-started/configuring-notifications) describes these options.

1. **Trim the email types.** On github.com/notifications, open **Manage notifications** in the left sidebar, then **Notification settings**. There you can drop email for repositories you only watch, keep it for conversations you take part in, and switch off emails about pull request pushes and your own updates.
2. **Quiet the CI runs.** On the same page, under **System**, open the **Actions** menu and choose [**Only notify for failed workflows**](https://docs.github.com/en/subscriptions-and-notifications/how-tos/managing-github-actions-notifications). A green build needs no email.
3. **Fix what you watch.** On a repository's main page, open the **Watch** menu. **Custom** lets you pick event types such as issues, pull requests, releases or security alerts. For repositories you no longer own, stop watching altogether.
4. **Stop team-wide review requests.** When your team is asked to review, everyone on it may be notified. A team maintainer or organization owner can turn on [auto assignment](https://docs.github.com/en/organizations/organizing-members-into-teams/managing-code-review-settings-for-your-team) in the team's **Settings**, under **Code review**. It replaces the team with a set number of people and passes over anyone whose GitHub status is Busy. For private repositories you need GitHub Team or Enterprise.
5. **Leave threads you are done with.** If you commented once and no longer need to follow, click **Unsubscribe** on the thread.

## Filter GitHub email by reason

Every GitHub notification email comes from notifications@github.com and carries a Cc address that says why you got it. The [full list is in GitHub's header reference](https://docs.github.com/en/subscriptions-and-notifications/reference/email-notification-headers). The ones that matter for a manager:

| Cc address | Why you got it | Where it goes |
| --- | --- | --- |
| review_requested@noreply.github.com | You or your team were asked to review | Dev/Action |
| mention@noreply.github.com | Someone mentioned you | Dev/Action |
| assign@noreply.github.com | You were assigned | Dev/Action |
| author@noreply.github.com | You opened the issue or pull request | Dev/Action |
| ci_activity@noreply.github.com | A workflow run you triggered finished | Dev/Action, once step 2 limits it to failures |
| security_alert@noreply.github.com | A vulnerability in a repository you get alerts for | Dev/Action, or a [digest](/blog/email-digest/) |
| comment@noreply.github.com | You once commented on it | Dev/FYI |
| team_mention@noreply.github.com | Your team was mentioned | Dev/FYI |
| push@noreply.github.com | A commit on a pull request you follow | Dev/FYI |
| state_change@noreply.github.com | Something you follow was opened or closed | Dev/FYI |
| subscribed@noreply.github.com | Activity in a repository you watch | Dev/FYI |

Team mentions can wait for a weekly skim only if somebody on the team has the job of answering them. If nobody does, move that address to the first group.

### In Gmail

Paste this into the search box and check that the results are what you expect:

`from:notifications@github.com {cc:review_requested@noreply.github.com cc:mention@noreply.github.com cc:assign@noreply.github.com cc:author@noreply.github.com cc:ci_activity@noreply.github.com cc:security_alert@noreply.github.com}`

The braces mean "any of these". If team mentions turn up in the results, add `-cc:team_mention@noreply.github.com` at the end. To [make it a filter](https://support.google.com/mail/answer/6579?hl=en), click **Show search options**, then **Create filter**. Choose **Apply the label** with Dev/Action, and **Skip the Inbox (Archive it)**.

Do the same for the second group, with the label Dev/FYI:

`from:notifications@github.com {cc:comment@noreply.github.com cc:team_mention@noreply.github.com cc:push@noreply.github.com cc:state_change@noreply.github.com cc:subscribed@noreply.github.com}`

Both groups now bypass your inbox, so open Dev/Action at set times and leave a message unread until you have dealt with it. GitHub mail with any other reason still lands where you will notice it. If accepted invitations to one-on-ones and interviews crowd the inbox too, [this calendar filter](/blog/best-gmail-filters/#7-routine-rsvps) files the routine ones.

### In Outlook

Create two folders and two rules. Each rule looks for mail from notifications@github.com, uses **Recipient address includes** with the reason addresses of one group, and moves the mail to its folder. Use new Outlook or Outlook on the web if you can. In classic Outlook, this kind of rule runs only while the app is open. The steps are in [Outlook rules that keep your inbox clear](/blog/best-outlook-rules/). Test both rules on real messages before you rely on them, because the reason sits in the Cc line.

### If your team is on GitLab

Select your avatar, then **Preferences**, then **Notifications**, and give each group and project [its own level](https://docs.gitlab.com/user/profile/notifications/): **Participate** for the ones your team owns, **On mention** or **Disabled** for the rest. The reason is in the footer of each email, so filter on a phrase from it, such as "you have been assigned an item".

## Trim Jira email

In Jira Cloud, select **Settings** at the top right, then **Notification settings** under your personal Jira settings, then **Spaces and work items**. [Atlassian's page](https://support.atlassian.com/jira-software-cloud/docs/manage-your-jira-personal-settings/) lists what you can switch off: email about work items you are watching, reported, are assigned, are mentioned in, or changed yourself.

A sensible manager setting is to keep mentions and assignments and turn off the others. The board and your standup cover the rest. If you run two teams and only one needs close attention, **Customize space notifications** lets you treat them differently.

What remains comes from a single address, in the form `jira@yourcompany.atlassian.net`. One more filter can label it Dev/Action and keep it out of the inbox. Your Jira admin's settings also apply, so if a switch seems to do nothing, ask them.

> Filters can file GitHub and Jira. They can't tell you that a customer bug matters more than an interview confirmation. BearlyMail scores each email and shows the high-priority ones first. The rest can wait for your next delivery. [Try BearlyMail free](/login)

## Give every alert an owner

Do not solve alerts with a filter. A label called "Alerts" with 2,000 unread messages looks like coverage, and nobody is reading it. That label is where Knight's 97 emails would have gone. Ask three questions of each alert instead:

1. **Does a person need to act within the hour?** Send it to a paging tool, to the on-call engineer, with a runbook link. You get it only in the weeks when that engineer is you.
2. **Does somebody need to act this week?** Have it open a ticket, so it enters the same queue as other work.
3. **Neither?** Delete the alert, or roll it into a weekly report.

Put Knight's error through them. The system that places your customers' orders reports a fault before the day begins. That's a yes to question 1, so it should ring one phone, and if nobody picks up, the next one. An email can't even tell you whether anyone has seen it.

Then take one morning's alerts to your next team meeting and do the same. The seven that cleared on their own are candidates for a higher threshold or removal.

### Write the alert for someone who has never seen it

Jeremy Nagel founded BearlyMail. Before that he was a developer, and one of his jobs began like this:

> "I enjoyed the new role. It was pretty chaotic when I started - the last backend developer had left months earlier and the other dev who joined at the same time as me was still figuring things out. The first deployment we did ended up being a disaster - we accidentally deleted crucial database indexes and had to stay late frantically trying to figure out what went wrong. Several other incidents happened in the next few months but we eventually got things under control."
>
> Jeremy Nagel, Founder of BearlyMail

The person who knew the system had gone, and two newcomers had to work out for themselves what normal looked like. One day your on-call engineer will be one of those two. So write each alert as if the only person who understands it has already left:

> **Checkout: card payments failing, over 5% for 10 minutes**
>
> **First step:** roll back the last deployment. Runbook: [link]
>
> **On call:** Sam, until Monday at 9 am. No answer in 15 minutes: Dana.
>
> **Last fixed by:** Priya, in March. What it was: [link]

### When someone wants to keep the email "just in case"

Somebody will object to deleting an alert, perhaps the person who was burned by the last outage. Offer a trial instead of an argument:

> "Let's turn it into a weekly count for a month. If we'd have acted on even one of them, it goes to the on-call phone. If not, we delete it."

If your director objects, the worry may be about hearing last. Answer that:

> "If customers are affected, you'll hear from me within the hour: what's broken, who has it and when I'll write next. The alerts themselves mostly clear before anyone touches them."

## Answer the people first

What is left is short, and most of it can be answered before you have solved anything:

| Who is writing | What they need today | What can wait |
| --- | --- | --- |
| Support, with a customer bug | Who is on it, and when the next update comes | The cause and the fix |
| A candidate | An answer, or the day they will have one | The formal offer |
| A product manager asking when it ships | A date, or the day you will have one | The estimate behind it |
| Your director asking how it is going | On track or not, and the biggest risk | The story, for your one-on-one |
| A team that needs a change from yours | Yes, no, or a link to the ticket | The design discussion |
| One of your engineers, blocked | A decision, or ten minutes on a call | Whatever is not blocking them |

Two replies you can send while you still don't know:

> **To support:** "Sam has this one and can reproduce it. Next update from me by 3:00, even if it's only that we're still looking."

> **To a candidate:** "Good question. I'm checking the start date with HR and will write again by Friday noon."

Each has a name or a time in it, which gives support something true to tell the customer. If the shipping question arrives every week, answer it with [one weekly update](/blog/product-manager-email/) that everyone can see.

## Maker time, manager time and your inbox

Paul Graham's 2009 essay on the [maker's schedule and the manager's schedule](https://paulgraham.com/makersschedule.html) argues that managers work in one-hour slots, while programmers prefer units of at least half a day, so a single meeting can ruin an afternoon. The essay is about meetings, and messages do the same damage in smaller pieces. You live on one schedule and lead people on the other.

A "quick question" to an engineer at 10:30 may cost more than the minute it takes to answer. A small 2007 study [logged 27 office workers for two weeks](https://erichorvitz.com/CHI_2007_Iqbal_Horvitz.pdf), developers among them. Answering an email alert led to a detour of almost 10 minutes on average, and getting back into the work took about 16 more, though times varied widely.

Three habits follow:

- **Send questions to engineers in one batch**, or keep them on a [running list for the one-on-one](/blog/email-management-for-managers/).
- **Say when you need the answer.** "By end of day tomorrow is fine" lets someone finish what they are doing.
- **Protect your own maker block.** If you still review designs or write code, close email for one half-day a week. There are ways to defend it in [email and deep work](/blog/email-and-deep-work/).

Another of Jeremy's developer jobs had a rhythm worth copying:

> "The new company was high performing but relaxed: there was a foosball table (and later a pool table) in the office. We'd write code for a few hours then go have a game of foosball."
>
> Jeremy Nagel, Founder of BearlyMail

Nobody is holding a problem in their head on the way to a foosball table. Find your team's version of that, such as lunch or the end of stand-up, and save your quick questions for it.

## An example week

| When | What |
| --- | --- |
| Daily except Thursday, 9:00, 20 minutes | Inbox (people only), then Dev/Action |
| Daily, 1:00, 15 minutes | Inbox, candidates first |
| Daily, 4:30, 20 minutes | Inbox, Dev/Action, note anything for tomorrow |
| Thursday morning | Maker block, email closed, on-call engineer has your phone number |
| Friday, 3:30, 10 minutes | Skim Dev/FYI, then mark it all read |

In a week when a release slips, keep the 9:00 session and drop the others: people first, then Dev/Action. On Friday, mark Dev/FYI read without looking. If something in there was meant for you, somebody will have mentioned you by then.

## Where this breaks down

- **You are on call.** During your rotation, alerts are your job. Use the paging tool, and suspend the schedule for that week.
- **You are in GitHub all day anyway.** Its own notifications inbox shows the reason as a label and has custom filters, so you may not need the emails.
- **Missed context.** You will occasionally learn about a heated pull request thread late. Ask your senior engineers to mention you when a discussion needs a decision, and the first filter will catch it.

## Do this in the next hour

1. **Twenty minutes:** the GitHub settings, and the Watch menu on your five noisiest repositories.
2. **Twenty minutes:** the two filters or rules, checked against last week's mail.
3. **Ten minutes:** Jira. Keep mentions and assignments only.
4. **Ten minutes:** one alert from this morning. Give it an owner or delete it.

Tomorrow's inbox should be mostly people. If they feel out of control too, go on to [email triage](/blog/email-triage/).

## How BearlyMail helps you read people before machines

The GitHub filters above sort the mail from one sender. BearlyMail, our own product, sorts the rest as well. It's an email client you open in a browser, with the Google Workspace, Microsoft 365 or Zoho account you have now. Here is what happens to the four streams.

- **People.** Under Guide Our AI, list your engineers, your director and your recruiter as VIPs, name your projects, and describe what's urgent to you, such as "a bug customers can see". Every email gets a priority score with that in mind. Only the high-priority part is on the screen at first, so support's escalation should be in front of you while the interview confirmations wait behind "Show all emails".
- **Aimed at you by a machine.** Connect GitHub, and an email about a pull request or an issue shows its current status. If the pull request is already merged, archive the review request and move on. An email in which a teammate mentions you is never rated below Urgent, and a failing check on your own pull request adds 20 points to the score. When support describes a bug in prose, you can create the issue from their email.
- **Ambient machine mail.** It waits for your next delivery. You get two to four a day, so the example week would be 9:00, 1:00 and 4:30. Give the status changes a category of their own, and Archive All gets rid of them together. Do that a few times without opening any, and BearlyMail offers to take the job over.
- **Alerts.** Leave these in your paging tool. BearlyMail never makes a sound, so an outage would wait in it as politely as Knight's 97 emails did.

When you're the one asking, set "Expect a reply within" as you send. If the platform team has said nothing in three days, you'll find the thread in Follow Up, along with the option of a drafted nudge.

GitHub is the only engineering tool with a connection built in. Email from Jira, GitLab or your monitoring is scored and sorted like any other. On a team account each person sees only their own mail, so there's no shared inbox for the on-call rotation.

There's a short page for [engineering managers](https://app.bearlymail.com/for/engineering-managers), and a 7-day trial that doesn't ask for a card. After that you pay by volume: $5 a month covers 3,000 AI-processed emails, and $15 covers 10,000. Turn GitHub down at the source first, and the smaller plan may be plenty.

[Try BearlyMail free](/login)

## Sources

- WilmerHale (2013). [Knight Capital Settles Rule 15c3-5 Violations with SEC, Agrees to Pay $12 Million](https://www.wilmerhale.com/en/insights/client-alerts/knight-capital-settles-rule-15c3-5-violations-with-sec-agrees-to-pay-12-million).
- GitHub Docs. [Configuring notifications](https://docs.github.com/en/subscriptions-and-notifications/get-started/configuring-notifications).
- GitHub Docs. [Managing GitHub Actions notifications](https://docs.github.com/en/subscriptions-and-notifications/how-tos/managing-github-actions-notifications).
- GitHub Docs. [Email notification headers](https://docs.github.com/en/subscriptions-and-notifications/reference/email-notification-headers).
- GitHub Docs. [Managing code review settings for your team](https://docs.github.com/en/organizations/organizing-members-into-teams/managing-code-review-settings-for-your-team).
- GitLab Docs. [Notification emails](https://docs.gitlab.com/user/profile/notifications/).
- Atlassian Support. [Manage your Jira personal settings](https://support.atlassian.com/jira-software-cloud/docs/manage-your-jira-personal-settings/).
- Google. [Create rules to filter your emails](https://support.google.com/mail/answer/6579?hl=en). Gmail Help.
- Graham, P. (2009). [Maker's Schedule, Manager's Schedule](https://paulgraham.com/makersschedule.html).
- Iqbal, S. T., & Horvitz, E. (2007). [Disruption and Recovery of Computing Tasks: Field Study, Analysis, and Directions](https://erichorvitz.com/CHI_2007_Iqbal_Horvitz.pdf). Proceedings of CHI 2007.
