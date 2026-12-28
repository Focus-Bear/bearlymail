---
title: "Email vs Slack: Which One for What?"
description: "Email vs Slack, settled with a decision table: what belongs in each, what chat interruptions cost, and async rules your team can copy."
date: 2026-12-25
category: email-at-work
keyword: email vs slack
keywords: [slack vs email, when to use email vs chat, async communication norms]
imageAlt: "A white desk seen from above with a phone, an open blank notebook, a pencil, glasses and a laptop"
takeaways:
  - "Use email for external people, decisions you need to find later and anything that can wait a day. Use Slack for quick internal questions and live coordination."
  - "Name the place before you cut the email. Atos, an IT company of about 80,000 people, set out in 2011 to replace its internal email, and in 2014 a trade report still saw a long way to go."
  - "Moving a conversation to chat does not remove the interruption. In one small study people went straight to about 71 percent of chat alerts, against 41 percent of email alerts."
  - "On Slack's free plan you can only see the most recent 90 days of history, so decisions need a home elsewhere."
  - "Agree on a response window for each channel, and one separate route for real emergencies."
faq:
  - q: "Is Slack better than email?"
    a: "Neither is better overall. Slack suits short internal exchanges where several people need to see the answer soon. Email suits external contacts, longer messages, formal records and anything that can wait a day. Most teams need both, plus an agreement about which kind of message goes where."
  - q: "When should you use email instead of Slack?"
    a: "Use email when the recipient is outside your company, when the message needs careful reading, when you will want to find it again in a year, or when no answer is needed today. Contracts, approvals, summaries of decisions and introductions all fit email better than a chat channel."
  - q: "Can Slack replace email completely?"
    a: "It can replace much of a team's internal email, but clients, suppliers, banks and job applicants will still write to your inbox. When the IT company Atos set out to end internal email, it built a whole platform to take its place, and three years later a trade report still saw a long way to go. You also need somewhere durable for decisions, because Slack's free plan shows only the most recent 90 days."
  - q: "How quickly should you reply on Slack?"
    a: "As quickly as your team has agreed. A reasonable starting point is half a working day when someone mentions you in a channel or sends you a direct message, with phone calls kept for emergencies. Write it down, because it is easy to assume that chat means now."
---

The short answer to email vs Slack: use email for people outside your company, for decisions and records, and for anything that can wait a day. Use Slack (or Teams, or any chat tool) for quick internal questions and for coordinating something that is happening now. If it is an emergency, use neither and call.

The harder part is getting a team to agree on it, so there is [a channel agreement](#a-channel-agreement-you-can-copy) below that you can paste into a shared document. With only five minutes, settle [one kind of message](#try-this-today).

## The boss who wanted email gone

Thierry Breton used to be France's finance minister. In February 2011 he was running Atos, an IT services company, and he announced that it would replace email with collaboration platforms. He gave himself three years. By the end of that year [the target was being reported as 18 months](https://www.cio.de/article/3668154/atos-will-e-mails-abschaffen.html), for the internal email of about 80,000 people in 42 countries.

He considered 90 percent of work email a waste of time, and the Daily Mail reported that he found only 20 in every 200 emails relevant. "Emails cannot replace the spoken word," he said. So Atos built people somewhere else to talk: a platform with room for discussions, meetings and communities.

In June 2014, more than three years after the announcement, [IT Pro looked at how it was going](https://www.itpro.com/email-clients/22219/email-banned-now-what/4). Atos claimed a faster time to market, more innovation and better wellbeing. The same article said there was still a long way to go before all email was banned.

And that was a company whose trade is IT, with its chief executive behind the plan. Email inside a team shrinks when people have another agreed place to ask, and agreeing takes longer than buying the tool. Until a team has agreed, a new hire may check both tools at 9 pm, because nobody has said which one counts.

## Email vs Slack: the decision table

Start with this one, and change any line your team disagrees with.

| Situation | Use | Why |
| --- | --- | --- |
| Client, supplier or job applicant | Email | They have it, and you both keep a copy |
| Quick question with a one-line answer | Slack, in a channel | Others can answer, and others can learn from it |
| Decision that people will ask about later | Email, or a [decision log](/blog/product-manager-email/) | Easier to find and to forward |
| Approval of a price, a hire or a contract | Email | It shows who approved what, and when |
| Release or event happening today | Slack | Short messages, several people, fast turns |
| Pull request waiting for review | The code tool, then a channel if it blocks someone today | [GitHub can already email the reviewer](/blog/engineering-manager-email/) |
| Explanation longer than a few paragraphs | Email or a document | Long chat messages are easy to skim and lose |
| Sensitive feedback or conflict | A conversation | Text strips out tone in both tools |
| Passwords and other secrets | Neither, use a password manager | Both tools keep a copy that others may be able to search |
| FYI to the whole company | Email or an announcement channel | One place, no replies needed |
| Weekly status | Shared document, or one weekly email | It gets read on the reader's schedule |
| Server down, building locked, client at the door | Phone call | Nobody should have to monitor a tool for this |

Picture a release day at a ten-person software company. A customer emails that their export fails. The reply stays in email, because the customer is outside the company, and support posts a link in #release. The engineers find the cause there in twenty short messages. The product manager decides to ship everything else today and the export on Thursday, writes that in the decision log, and emails the customer the date. A week later, nobody has to search #release to find out what was agreed.

If you keep nothing else from the table, ask two questions before you write. **Does it need an answer today?** If no, email is fine. **Will anyone need to find this in six months?** If yes, keep it out of chat, or copy the outcome somewhere durable.

## How do Slack and email differ in practice?

### Who can see it

Email goes to named people. A Slack channel message goes to a room, including people who join the channel later. That makes channels good for questions whose answers help more than one person. It also makes direct messages a poor place for project decisions, since nobody else can see them.

### How long it lasts

Email sits in your mailbox until you or a retention policy removes it. Chat history depends on your plan. On the free version of Slack, [you can see only the most recent 90 days of messages and files](https://slack.com/help/articles/27204752526611-Feature-limitations-on-the-free-version-of-Slack). Older ones come back if you upgrade, but anything more than a year old is deleted. If your team is on that plan, a decision made in chat in early January is hidden by the middle of April.

### Who gets interrupted

An email usually alerts only the people it is addressed to. In Slack the sender has more reach. [`@channel` notifies every member of a channel, active or away, while `@here` notifies only active members](https://slack.com/help/articles/202009646-Notify-a-channel-or-workspace). Used on a channel of 60 people for a question one person can answer, either one can interrupt dozens of people for nothing. In channels of six or more, Slack normally asks you to confirm first, which is a good moment to ask who needs to see it.

### How fast people expect an answer

Both tools let you reply whenever you like. The difference is social: chat looks like a conversation, so silence can feel like someone ignoring you.

Ask your own team what they expect from each, and put a number in the question: "If I message you at 10 and you're in a meeting, when do you owe me an answer? What if it's an email?" If three people give three answers, you have found out why somebody is annoyed.

## Does Slack reduce interruptions?

Probably not by itself. Suppose Breton's 90 percent is right for your company too. Move everything to chat and nine messages in ten are still a waste of time, except that now each of them can light up a phone. Your inbox shrinks while the number of things asking for your attention stays the same. In Microsoft's [2025 figures for its own customers](https://www.microsoft.com/en-us/worklab/work-trend-index/breaking-down-infinite-workday), the average worker gets 117 emails a day, and 153 Teams messages each weekday as well.

Chat also seems harder to put off. One older study compared the two side by side, by [logging what 27 people at one software company did for two weeks](https://erichorvitz.com/CHI_2007_Iqbal_Horvitz.pdf). When an email alert appeared, they went to it within 15 seconds about 41 percent of the time. For chat alerts it was about 71 percent. The detour was long either way: nine and a half minutes on average for email and eight for chat. These were the chat programs of 2007, so trust the direction more than the exact figures.

There is something on the other side of the scale. In a [diary study of 174 employees](https://doi.org/10.1002/job.2239), feeling interrupted by online messages went with time pressure and a worse mood, but answering them also went with a sense of getting things done. That may be one reason chat is hard to close. Jeremy Nagel, who founded BearlyMail, had read the advice and loved it anyway:

> "I used to love Slack (the instant messaging platform for work). It gives me a buzz seeing new messages come in. The emojis, the GIFs, the #random channel, the other workspaces - what a thrill! Constantly seeking novelty disrupts my ability to stay in flow. I knew this of course - I've read lots of books about productivity - but changing this habit felt hard."
>
> Jeremy Nagel, Founder of BearlyMail

If that sounds familiar, don't count on knowing better. Decide in advance when chat is open, which is what [the four habits](#how-to-use-slack-without-living-in-it) below are for.

Cal Newport's name for the underlying pattern is the ["hyperactive hive mind"](https://www.city-journal.org/article/inboxed): work run through a constant flow of unscheduled messages. By that argument, swapping email for Slack changes the tool and keeps the way of working. More on the research is in [the real cost of email interruptions](/blog/cost-of-email-interruptions/).

## A channel agreement you can copy

Atos built a platform for about 80,000 people. A team of eight can do the job with one page:

> **Where we put things**
>
> **Email:** anything external, anything formal, and internal messages that can wait. Reply within one business day.
>
> **Slack channels:** questions and updates about work in progress. If someone mentions you, reply within half a working day. Being offline is normal.
>
> **Slack direct messages:** something one person needs to deal with today, or a small matter between two people. Reply within half a working day. If it affects the project, move it to the channel.
>
> **Phone:** the only channel for emergencies. If you did not get a call, it was not an emergency.
>
> **Decisions:** whoever makes the decision writes it in the project document the same day, wherever the discussion happened.
>
> **@channel and @here:** only when most of the people in the channel need to act today.

Change the time windows to ones your team believes. The email half of the agreement, including subject tags and after-hours rules, is covered in [team email norms](/blog/team-email-norms/), and the reasoning behind response windows is in [email response time](/blog/email-response-time-expectations/).

> Email can only be the channel for things that wait if it stops arriving all day. BearlyMail, our email client, holds mail that isn't urgent and brings it in two, three or four times a day. [Try BearlyMail free](/login)

### The first week

People will forget the page, because their fingers know where they usually type. Expect a week like this:

- **Monday.** Paste the agreement into the main channel, pin it, and give it an end date: "We're trying this until the end of the month. Then we change whatever didn't work."
- **Tuesday.** Someone asks you to approve a price in a direct message. Answer, then move it: "Yes to $2,000. I'll confirm by email so there's a record."
- **Wednesday.** Someone emails the whole team to ask what time the release goes out. Reply where the answer helps the others too: "Answering in #release so everyone sees it."
- **Thursday.** A decision gets made in chat, and by the end of the day it isn't in the project document. Ask the person who made it to add two lines.
- **Friday.** Spend five minutes in the team meeting on one question: which message went to the wrong place most often? Fix that line of the agreement first.

In a launch week or a crisis, change the page for a few days and say when it goes back: "Until Friday, everything about the launch goes in #launch and we answer within the hour. On Monday the normal rules return."

### When your boss is the one who breaks it

If your manager drops a contract question into #general, don't quote the rules. Answer it in the right place, and say where that is:

> "Good question. I'll answer on the contract email so it stays with the paperwork. You'll have it by noon."

If your boss wants everything in Slack, agree to the easy part and name the part that isn't:

> "Happy to move our internal questions to Slack. Can we keep approvals, and anything a client may ask about later, in email? I'd like us to be able to find them next year."

And if the expectation is an instant answer everywhere, offer times and a way around them:

> "I check Slack at 11, 2 and 4:30. If something can't wait for the next one, call me and I'll pick up."

## How to use Slack without living in it

If you want chat to behave more like email, with replies in batches, four habits do most of the work.

1. **Write the whole question in one message.** "Hi, quick question" followed by silence makes the other person wait and watch. Try: "Hi Sam, can the March invoice go out without the PO number? Need to know by 3 pm Thursday."
2. **Reply in threads.** Thread replies in a channel [notify people who started the thread, replied to it or were mentioned](https://slack.com/help/articles/115000769927-Use-threads-to-organize-discussions), so everyone else is left alone by default.
3. **Set notification hours.** On desktop, click your profile picture, choose Preferences, and set the days and times under [Working hours](https://slack.com/help/articles/214908388-Pause-notifications-with-Do-Not-Disturb). You can also pause notifications for a period from the same profile menu. Someone sending you a direct message can still override a pause once a day if it is urgent.
4. **Schedule late messages.** Slack lets you [schedule a message](https://slack.com/help/articles/201457107-Send-schedule-and-draft-messages) from the icon beside the send button, so an idea at 9 pm can arrive at 9 am. On a phone, tap and hold the send button.

Then check chat at set points in the day, the way you would with [email batching](/blog/email-batching/). For someone who needs two quiet hours each morning, that might mean Slack paused until 11 am, with a status that says so and a phone number for emergencies.

And do not follow an ordinary email with a chat asking whether the person saw it. If it was urgent enough to chase, it belonged in chat or on the phone in the first place.

## How to move a conversation from one to the other

Threads often start in the wrong place. A single line fixes it.

**From Slack to email**, when it gets long or involves a client:

> "This is getting detailed, so I'll write it up in an email with the options and send it by end of day. Please hold replies until then."

**From email to Slack**, when six people are replying at once and nobody on the thread is outside the company:

> "Let's sort this out in #launch this afternoon. I'll reply here with the decision so everyone has it."

**From either one to a call**, when you have gone back and forth three times:

> "I think ten minutes on the phone will be quicker. Are you free at 2?"

In each case someone should post the result where the thread began. Otherwise half the group is still waiting for an answer.

If Slack itself is filling your inbox with notification emails, you can have them bundled once an hour or switch them off. See [email digests](/blog/email-digest/).

## When these rules do not fit

- **Clients who share a channel with you** will expect to talk there. Send them each decision by email as well, so both sides have a copy.
- **Support and on-call teams** may need to watch a channel continuously. Rotate the job so one person watches and the rest do not.
- **Regulated work** may dictate which tool holds the record. Your compliance rules beat any table here.
- **Teams spread across time zones** often do better treating chat as slow by default, since someone is always asleep.
- **Very small teams** can run on almost no email internally. They still need a place to write decisions down.

## Try this today

Breton could announce a date for the whole company. You only need one line of the page to start. Pick the kind of message your team argues about most, such as status updates or urgent requests. Post this in your main channel: "Can we agree that [type of message] goes in [place], and that a reply by [time] is fine?" If you do not run the team, check with the person who does first. If nobody objects by tomorrow, add it to the agreement and pick the next one.

More guides on working with colleagues are in the [email at work](/blog/category/email-at-work/) section.

## How BearlyMail helps with the email half of the agreement

BearlyMail is our own product, and it won't do a thing about your chat: it has no connection to Slack or Teams. It works in the browser on top of a Gmail, Google Workspace or Microsoft 365 account, and it can make email behave the way the agreement says. Piece by piece:

- **"Anything external."** Add a category for customers and one for suppliers, each with a line of description, and their mail is grouped apart from the internal kind. Then open Settings, Guide Our AI, and write down what counts as urgent for you, such as "a customer can't export their data." Every email gets a priority score. One that scores 75 or more is there within minutes, marked "Urgent - delivered early".
- **"Internal messages that can wait."** So they wait. The weekly status and the all-company FYI are held until the next of your two, three or four daily deliveries, and a bar at the top shows when that is.
- **"Reply within one business day."** Star an email that needs an answer and it moves to Action, the list of what you owe people. Press Reply there, and you get a suggested answer to edit. If all you can say today is when, tick "I still need to take action" and the thread stays there after you send.
- **"Whoever makes the decision writes it in the project document."** Still your job. When six people have replied at once, the summary at the top of the thread gives you something to write it from. Months later you can search for "export" and find the email in which you moved it to Thursday.
- **The people the agreement can't reach.** You can't @mention a supplier. Set "Expect a reply within" to 3 days when you reply to one, and if nothing has come by then, the thread shows up in Follow Up with the days counted. Open it and press Reply, and BearlyMail drafts a polite nudge.

BearlyMail has no alerts or sounds, so keep the line about phones and emergencies. It has no shared inbox either, and you can't assign a thread to a colleague. If your team does nearly everything in chat and you get ten emails a day, you don't need it.

Trying it takes a week and no credit card. Staying costs $5 a month for one person on the Starter plan, or $40 for up to five people on Enterprise.

[Try BearlyMail free](/login)

## Sources

- CIO.de (2011). [Zero-Mail-Policy: Atos will E-Mails abschaffen](https://www.cio.de/article/3668154/atos-will-e-mails-abschaffen.html). In German.
- IT Pro (2014). [Email banned: Now what?](https://www.itpro.com/email-clients/22219/email-banned-now-what/4).
- Slack Help Center. [Feature limitations on the free version of Slack](https://slack.com/help/articles/27204752526611-Feature-limitations-on-the-free-version-of-Slack).
- Slack Help Center. [Notify a channel or workspace](https://slack.com/help/articles/202009646-Notify-a-channel-or-workspace).
- Slack Help Center. [Use threads to organize discussions](https://slack.com/help/articles/115000769927-Use-threads-to-organize-discussions).
- Slack Help Center. [Pause notifications with Do Not Disturb](https://slack.com/help/articles/214908388-Pause-notifications-with-Do-Not-Disturb).
- Slack Help Center. [Send, schedule and draft messages](https://slack.com/help/articles/201457107-Send-schedule-and-draft-messages).
- Microsoft (2025). [Work Trend Index Special Report: Breaking down the infinite workday](https://www.microsoft.com/en-us/worklab/work-trend-index/breaking-down-infinite-workday).
- Iqbal, S. T., and Horvitz, E. (2007). [Disruption and Recovery of Computing Tasks: Field Study, Analysis, and Directions](https://erichorvitz.com/CHI_2007_Iqbal_Horvitz.pdf). Proceedings of CHI 2007.
- Sonnentag, S., Reinecke, L., Mata, J., and Vorderer, P. (2018). [Feeling interrupted - being responsive: How online messages relate to affect at work](https://doi.org/10.1002/job.2239). Journal of Organizational Behavior, 39(3), 369-383.
- Jones, B. (2021). [Inboxed](https://www.city-journal.org/article/inboxed). City Journal. A review of Cal Newport's A World Without Email.
