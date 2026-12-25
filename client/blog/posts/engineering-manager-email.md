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
  - "GitHub puts the reason for each notification in a Cc address, so one filter can keep review requests and mentions and archive the rest."
  - "Turn notifications off at the source first, and filter only what you still want a record of."
  - "An alert that needs a human belongs in a paging tool with an on-call owner, not in a manager's inbox."
  - "Check email between meetings if that suits you, but do not push that rhythm onto the people writing code."
faq:
  - q: "How do I stop getting so many GitHub notification emails?"
    a: "Start with what you watch. On each repository, open the Watch menu and pick Custom to choose event types, or stop watching it. Then open your GitHub notification settings and untick the email types you do not need, such as pull request pushes and your own activity. Filter whatever is left by its reason address, for example review_requested@noreply.github.com."
  - q: "Can I filter GitHub emails by type in Gmail?"
    a: "Yes. GitHub adds a Cc address that names the reason you were notified, such as mention@noreply.github.com or subscribed@noreply.github.com. In Gmail you can search with cc: followed by that address, check the results, and turn the search into a filter that labels, archives or stars the message."
  - q: "Should alerts go to an engineering manager's email?"
    a: "Only as a record. If an alert needs someone to act soon, send it to a paging tool with a named on-call person, because email gives no sign of whether anyone has picked it up. If nobody needs to act, a weekly summary is enough. A copy of every alert in your inbox mostly teaches you to ignore alerts."
  - q: "How often should an engineering manager check email?"
    a: "Two or three sessions on a normal day is a reasonable start, placed in the gaps between meetings. Give real emergencies a different channel so email never has to be watched. If you still write code, keep one half-day block a week with email closed, and tell your team how to reach you during it."
quote: "Detailed, neutral comments work fine in writing. That's all a good code review is. The test I use is whether I'm tempted to type \"like I told you last time\". If I am, I close the reply box and we have a call."
cta:
  heading: "Get the people out from under the machine mail"
  text: "BearlyMail works on top of the Gmail or Outlook account your team already uses. It summarizes long threads, and its Follow Up view shows where you are still waiting on a candidate, a peer or your director."
  inline: "These filters cover GitHub. For the other tools that email you, BearlyMail scores every message from 0 to 100, sorts it into categories it learns, and holds what is not urgent for two to four deliveries a day."
---

Engineering manager email gets manageable once you split it into two streams: messages written by people and messages written by machines. Cut machine mail at the source, filter the rest by the reason it was sent, and keep your inbox for reports, peers, candidates and stakeholders. Most of the setup fits into one hour.

If you have five minutes, do the GitHub part: unwatch repositories you no longer own and turn off email for pushes and your own activity. After that come the filters, Jira, a rule for alerts, and a week that leaves room for deep work.

## Why engineering manager email is mostly noise

Picture a hypothetical Tuesday. You manage eight engineers across two services. Between 8 am and noon you receive:

- 31 GitHub emails: pushes to pull requests, comments on threads you once replied to, three review requests
- 14 Jira emails: status changes, two assignments, one mention
- 9 monitoring alerts, seven of which cleared without anyone touching them
- 4 recruiting messages: a resume, two interview confirmations, a candidate asking about start dates
- 5 messages from people: your director, a product manager, support escalating a customer bug, and two of your engineers

The numbers are made up, but the shape may be familiar. That is 63 emails, and about 15 of them need you. The candidate's question and the customer bug are the ones that cost something if they wait, and in a list sorted by time they look the same as everything else.

Here is the sort to aim for:

| Stream | Examples | Where it goes | When you read it |
| --- | --- | --- | --- |
| People | Reports, director, peers, support, candidates | Inbox | Every session |
| Aimed at you by a machine | Review requested, mentioned, assigned | Label: Dev/Action | Once or twice a day |
| Ambient machine mail | Pushes, state changes, watched repositories | Off, or label: Dev/FYI | Weekly skim, or never |
| Alerts | Errors, latency, failed jobs | Paging tool or team channel | By whoever is on call |

## Turn GitHub notification email down at the source

A filter hides a message that should never have been sent. Change what gets sent first. These options are described in [GitHub's notification documentation](https://docs.github.com/en/account-and-profile/managing-subscriptions-and-notifications-on-github/setting-up-notifications/configuring-notifications).

1. **Fix what you watch.** On a repository's main page, open the **Watch** menu. **Custom** lets you pick event types such as issues, pull requests, releases, security alerts or discussions. For repositories you no longer own, stop watching altogether.
2. **Trim the email types.** On github.com/notifications, open **Manage notifications** in the left sidebar, then **Notification settings**. You can choose whether to be emailed about comments, pull request reviews, pull request pushes and your own activity. Pushes and your own activity are the easiest to drop.
3. **Stop team-wide review requests.** If your team is requested as a reviewer, everyone may be notified. An organization can change this: in the team's **Settings**, under **Code review**, select **Only notify requested team members**. The same page has [auto assignment](https://docs.github.com/en/organizations/organizing-members-into-teams/managing-code-review-settings-for-your-team), which picks individual reviewers by round robin or load balancing. That helps your whole team's inbox as well as yours.
4. **Leave threads you are done with.** If you commented once and no longer need to follow, use **Unsubscribe** on the thread.

## Filter GitHub email by reason

Every GitHub notification email comes from notifications@github.com and carries a Cc address that says why you got it, which makes it easy to filter. The [full list is in GitHub's header reference](https://docs.github.com/en/subscriptions-and-notifications/reference/email-notification-headers). The ones that matter for a manager:

| Cc address | Meaning | Suggested action |
| --- | --- | --- |
| review_requested@noreply.github.com | You or your team were asked to review | Dev/Action |
| mention@noreply.github.com | Someone mentioned you | Dev/Action |
| assign@noreply.github.com | You were assigned | Dev/Action |
| security_alert@noreply.github.com | A vulnerability in a repository you get alerts for | Dev/Action |
| team_mention@noreply.github.com | Your team was mentioned | Dev/FYI |
| push@noreply.github.com | A commit on a pull request you follow | Archive |
| state_change@noreply.github.com | Something you follow was opened or closed | Archive |
| subscribed@noreply.github.com | Activity in a repository you watch | Archive |

### In Gmail

Paste this into the search box and check that the results are what you expect:

`from:notifications@github.com {cc:review_requested@noreply.github.com cc:mention@noreply.github.com cc:assign@noreply.github.com cc:security_alert@noreply.github.com}`

The braces mean "any of these". Then [make it a filter](https://support.google.com/mail/answer/6579?hl=en): click **Show search options** in the search box, click **Create filter**, and choose to apply the label Dev/Action. Build a second one for the noise and have it skip the inbox:

`from:notifications@github.com {cc:push@noreply.github.com cc:state_change@noreply.github.com cc:subscribed@noreply.github.com}`

More recipes are in [Gmail filters that sort your inbox](/blog/best-gmail-filters/).

### In Outlook

Create two folders, then two rules that look for mail from notifications@github.com with the reason address among the recipients, and move each group to its folder. The steps for each version of Outlook are in [Outlook rules that keep your inbox clear](/blog/best-outlook-rules/). Test with a handful of real messages before you rely on it.

<!-- cta -->

## Trim Jira email

In Jira Cloud, select **Settings** at the top right, then **Notification settings** under your personal Jira settings. [Atlassian's page](https://support.atlassian.com/jira-software-cloud/docs/manage-your-jira-personal-settings/) lists what you can switch off: email about work items you are watching, reported, are assigned, are mentioned in, or changed yourself.

A sensible manager setting is to keep mentions and assignments and turn off the rest. You will still see progress, on the board. If your team has standups or a weekly review, you will hear about most status changes there.

Jira already groups comment and work log updates into a single summary email. Your admin's settings also apply, so if an option seems to do nothing, ask them.

## Give every alert an owner

Do not solve alerts with a filter. A label called "Alerts" with 2,000 unread messages looks like coverage, and nobody is reading it. Decide per alert, using three questions:

1. **Does a person need to act within the hour?** Send it to a paging tool, to the on-call engineer, with a runbook link. You are not on the recipient list unless you are on the rota.
2. **Does somebody need to act this week?** Have it open a ticket, so it enters the same queue as other work.
3. **Neither?** Delete the alert, or roll it into a weekly report.

Bring the nine alerts from the example Tuesday to your next team meeting and run each through the questions. Seven that cleared on their own are candidates for a higher threshold or removal. Each one you delete disappears from every inbox on the team.

## Maker time, manager time and your inbox

Paul Graham's 2009 essay on the [maker's schedule and the manager's schedule](https://www.paulgraham.com/makersschedule.html) argues that managers work in one-hour slots, while programmers need blocks of at least half a day, so a single meeting can wreck an afternoon. The essay is about meetings. Applying it to messages is our extension, but it fits the engineering manager's odd position: you live on one schedule and lead people on the other.

There is some evidence on what an alert costs. A [two-week logging study of 27 office workers](https://erichorvitz.com/CHI_2007_Iqbal_Horvitz.pdf), including developers and program managers, found that after responding to an email alert people spent on average nearly 10 minutes on the diversion, then another 10 to 15 minutes getting back to focused work on the original task. It is a small study from 2007 with wide variation, and some of those diversions were chosen. Even so, a "quick question" to an engineer at 10:30 may cost more than the minute it takes to answer.

Three habits follow:

- **Send questions to engineers in one batch**, or save them for the one-on-one. The [guide for managers](/blog/email-management-for-managers/) has a running-list format.
- **Say when you need the answer.** "By end of day tomorrow is fine" lets someone finish what they are doing.
- **Protect your own maker block.** If you still review designs or write code, close email for one half-day a week. See [email and deep work](/blog/email-and-deep-work/) for ways to defend it.

<!-- quote -->

## An example week

| When | What |
| --- | --- |
| Daily except Thursday, 9:00, 20 minutes | Inbox (people only), then Dev/Action |
| Daily, 1:00, 15 minutes | Inbox, candidates first |
| Daily, 4:30, 20 minutes | Inbox, Dev/Action, note anything for tomorrow |
| Thursday morning | Maker block, email closed, on-call has your phone number |
| Friday, 3:30, 10 minutes | Skim Dev/FYI, then archive all of it |

Candidates go first at 1:00 because a slow reply can lose you a hire. When support escalates a customer bug, reply with an owner and a time for the next update. You do not need the fix to send that.

There is also a short page on how BearlyMail applies to [engineering managers](https://app.bearlymail.com/for/engineering-managers).

## Where this breaks down

- **You are on call.** During your rotation, alerts are your job. Use the paging tool, and suspend the schedule for that week.
- **Your team reviews through email.** Some open source and kernel-style projects run review on mailing lists. There, the mail is the work, and you need threads and labels per project.
- **Filters go stale.** New repositories, new bots and new tools appear every month. Put a 15-minute filter check in your calendar each quarter.
- **Missed context.** You will occasionally learn about a heated pull request thread late. Ask your senior engineers to mention you when a discussion needs a decision, and the mention filter will catch it.

## Do this in the next hour

Finish the GitHub settings, then create the two filters above and check them against last week's mail. In Jira, keep mentions and assignments only. Then add "which alerts should we delete?" to your next team agenda. If your non-machine mail still feels out of control after that, [email triage](/blog/email-triage/) is the next thing to read, and there are guides for other roles in [email at work](/blog/category/email-at-work/).

## Sources

- GitHub Docs. [Configuring notifications](https://docs.github.com/en/account-and-profile/managing-subscriptions-and-notifications-on-github/setting-up-notifications/configuring-notifications).
- GitHub Docs. [Email notification headers](https://docs.github.com/en/subscriptions-and-notifications/reference/email-notification-headers).
- GitHub Docs. [Managing code review settings for your team](https://docs.github.com/en/organizations/organizing-members-into-teams/managing-code-review-settings-for-your-team).
- Atlassian Support. [Manage your Jira personal settings](https://support.atlassian.com/jira-software-cloud/docs/manage-your-jira-personal-settings/).
- Google. [Create rules to filter your emails](https://support.google.com/mail/answer/6579?hl=en). Gmail Help.
- Graham, P. (2009). [Maker's Schedule, Manager's Schedule](https://www.paulgraham.com/makersschedule.html).
- Iqbal, S. T., & Horvitz, E. (2007). [Disruption and Recovery of Computing Tasks: Field Study, Analysis, and Directions](https://erichorvitz.com/CHI_2007_Iqbal_Horvitz.pdf). Proceedings of CHI 2007.
