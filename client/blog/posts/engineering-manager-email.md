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
  - "An alert that needs a human belongs in a paging tool with an on-call owner, not in a manager's inbox."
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
quote: "Detailed, neutral comments work fine in writing. That's all a good code review is. The test I use is whether I'm tempted to type \"like I told you last time\". If I am, I close the reply box and we have a call."
cta:
  heading: "Get the people out from under the machine mail"
  text: "BearlyMail works on top of your work mailbox. Connect GitHub, and emails about pull requests and issues show their current status. Its Follow Up view shows where you are still waiting on a candidate, a peer or your director."
  inline: "These filters cover GitHub and Jira. For the other tools that email you, BearlyMail gives every message a priority score, sorts it into categories it learns, and delivers the ones that can wait two, three or four times a day."
---

Engineering manager email gets manageable once you split it into two streams: messages written by people and messages written by machines. Cut machine mail at the source, filter what is left by the reason it was sent, and keep your inbox for your engineers, peers, candidates and stakeholders. Allow about an hour for the setup.

If you have five minutes, unwatch the GitHub repositories you no longer own and turn off email for pushes and your own updates.

## Why engineering manager email is mostly noise

Picture a hypothetical Tuesday. You manage eight engineers across two services. Between 8 am and noon you receive:

- 31 GitHub emails: pushes to pull requests, finished CI runs, comments on threads you once replied to, three review requests
- 14 Jira emails: status changes, two assignments, one mention
- 9 monitoring alerts, seven of which cleared without anyone touching them
- 4 recruiting messages: a resume, two interview confirmations, a candidate asking about start dates
- 5 messages from people: your director, a product manager, support escalating a customer bug, and two of your engineers

Of those 63 emails, about 15 need someone to act. The candidate's question and the customer bug cost the most if they wait, and in a list sorted by time they look the same as everything else. Aim for this sort:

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

<!-- cta -->

## Give every alert an owner

Do not solve alerts with a filter. A label called "Alerts" with 2,000 unread messages looks like coverage, and nobody is reading it. Ask three questions of each alert instead:

1. **Does a person need to act within the hour?** Send it to a paging tool, to the on-call engineer, with a runbook link. You get it only in the weeks when that engineer is you.
2. **Does somebody need to act this week?** Have it open a ticket, so it enters the same queue as other work.
3. **Neither?** Delete the alert, or roll it into a weekly report.

Take one morning's alerts to your next team meeting and run each through the questions. The seven that cleared on their own in the example are candidates for a higher threshold or removal.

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

If the shipping question arrives every week, answer it with [one weekly update](/blog/product-manager-email/) that everyone can see.

## Maker time, manager time and your inbox

Paul Graham's 2009 essay on the [maker's schedule and the manager's schedule](https://paulgraham.com/makersschedule.html) argues that managers work in one-hour slots, while programmers prefer units of at least half a day, so a single meeting can ruin an afternoon. The essay is about meetings, and applying it to messages is our extension. You live on one schedule and lead people on the other.

A "quick question" to an engineer at 10:30 may cost more than the minute it takes to answer. A small 2007 study [logged 27 office workers for two weeks](https://erichorvitz.com/CHI_2007_Iqbal_Horvitz.pdf), developers among them. Answering an email alert led to a detour of almost 10 minutes on average, and getting back into the work took about 16 more, though times varied widely.

Three habits follow:

- **Send questions to engineers in one batch**, or keep them on a [running list for the one-on-one](/blog/email-management-for-managers/).
- **Say when you need the answer.** "By end of day tomorrow is fine" lets someone finish what they are doing.
- **Protect your own maker block.** If you still review designs or write code, close email for one half-day a week. There are ways to defend it in [email and deep work](/blog/email-and-deep-work/).

<!-- quote -->

## An example week

| When | What |
| --- | --- |
| Daily except Thursday, 9:00, 20 minutes | Inbox (people only), then Dev/Action |
| Daily, 1:00, 15 minutes | Inbox, candidates first |
| Daily, 4:30, 20 minutes | Inbox, Dev/Action, note anything for tomorrow |
| Thursday morning | Maker block, email closed, on-call engineer has your phone number |
| Friday, 3:30, 10 minutes | Skim Dev/FYI, then mark it all read |

## Where this breaks down

- **You are on call.** During your rotation, alerts are your job. Use the paging tool, and suspend the schedule for that week.
- **You are in GitHub all day anyway.** Its own notifications inbox shows the reason as a label and has custom filters, so you may not need the emails.
- **Missed context.** You will occasionally learn about a heated pull request thread late. Ask your senior engineers to mention you when a discussion needs a decision, and the first filter will catch it.

## Do this in the next hour

Finish the GitHub settings, create the filters and check them against last week's mail. In Jira, keep mentions and assignments only. If the mail from people still feels out of control, go on to [email triage](/blog/email-triage/). BearlyMail, our own email client, has a short page for [engineering managers](https://app.bearlymail.com/for/engineering-managers).

## Sources

- GitHub Docs. [Configuring notifications](https://docs.github.com/en/subscriptions-and-notifications/get-started/configuring-notifications).
- GitHub Docs. [Managing GitHub Actions notifications](https://docs.github.com/en/subscriptions-and-notifications/how-tos/managing-github-actions-notifications).
- GitHub Docs. [Email notification headers](https://docs.github.com/en/subscriptions-and-notifications/reference/email-notification-headers).
- GitHub Docs. [Managing code review settings for your team](https://docs.github.com/en/organizations/organizing-members-into-teams/managing-code-review-settings-for-your-team).
- GitLab Docs. [Notification emails](https://docs.gitlab.com/user/profile/notifications/).
- Atlassian Support. [Manage your Jira personal settings](https://support.atlassian.com/jira-software-cloud/docs/manage-your-jira-personal-settings/).
- Google. [Create rules to filter your emails](https://support.google.com/mail/answer/6579?hl=en). Gmail Help.
- Graham, P. (2009). [Maker's Schedule, Manager's Schedule](https://paulgraham.com/makersschedule.html).
- Iqbal, S. T., & Horvitz, E. (2007). [Disruption and Recovery of Computing Tasks: Field Study, Analysis, and Directions](https://erichorvitz.com/CHI_2007_Iqbal_Horvitz.pdf). Proceedings of CHI 2007.
