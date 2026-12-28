---
title: "Gmail Multiple Inboxes: Build an Action Dashboard"
description: "Set up Gmail multiple inboxes as a work dashboard: Action, Waiting and Read later panels, more searches to paste for your job, and a daily routine."
date: 2026-12-25
category: gmail
keyword: gmail multiple inboxes
keywords: [multiple inboxes gmail setup, gmail multiple inboxes search query, gmail inbox sections, gmail dashboard]
imageAlt: "A row of white mailboxes beside a road, with one green mailbox at the end"
takeaways:
  - "Multiple inboxes adds panels to your Gmail inbox, and each panel shows the results of a search you write."
  - "Gmail allows up to five panels. Three are enough to start: Action (`is:starred`), Waiting (`label:waiting`) and Read later (`label:read-later`)."
  - "You can only set it up on a computer, and the Gmail phone apps do not offer it. If you need sections on a phone, use Priority Inbox."
  - "Panels only work if you archive. Once an email is starred or labeled, take it out of the main inbox."
  - "Keep the Waiting panel even if you drop the others. People ask for what you owe them, and nobody reminds you about what you are owed."
faq:
  - q: "What is Multiple inboxes in Gmail?"
    a: "Multiple inboxes is a Gmail inbox type that adds up to five extra sections to your inbox page. Each section shows the emails that match a search you choose, such as is:starred or label:waiting. It does not create new email addresses or move any mail. You are looking at the same mailbox through several saved searches at once."
  - q: "How do I set up multiple inboxes in Gmail?"
    a: "On a computer, open Gmail and click Settings. Next to Inbox type, choose Multiple inboxes, then click Customize. For each section, enter a search and a section name. Set the maximum page size, which is how many emails each section shows, choose a position for the sections, and click Save Changes. You cannot do this setup in the phone app."
  - q: "Can I use multiple inboxes in the Gmail app?"
    a: "No. You need a computer to set it up, and it is missing from the app's list of inbox types. On a phone, you can reach the same mail by opening your Starred view or a label from the menu. If you want sections there, choose Priority Inbox, which the app does offer."
  - q: "Is Multiple inboxes the same as adding another Gmail account?"
    a: "No, though the name suggests it. Multiple inboxes splits one account into panels. To read mail from a second account you add that account to Gmail separately. You can still use a panel to group mail sent to one particular address, with a search such as deliveredto:username@example.com, if that mail already arrives in this mailbox."
  - q: "What is the difference between Priority Inbox and Multiple inboxes?"
    a: "Priority Inbox gives you ready-made sections, such as Important and unread or Starred, plus sections based on your labels. Multiple inboxes lets you write any search for each panel, so it is more flexible and takes more setup. Priority Inbox also works in the phone app, while Multiple inboxes is for the computer."
---

Gmail multiple inboxes is an inbox type that puts extra panels on your inbox page, each showing the results of a search you write. Set up three of them (what you need to do, what you are waiting for, and what you want to read) and a busy work inbox opens as a dashboard. To turn it on, open Gmail on a computer, click **Settings**, choose **Multiple inboxes** next to "Inbox type", then click **Customize**.

The name misleads people. This feature has nothing to do with adding a second email account. It shows one mailbox through several windows.

## The setup behind 407,528 views

In 2013 Andreas Klinger updated [a blog post about how he uses Gmail](https://klinger.io/posts/how-to-use-gmail-more-efficiently). The page shows 407,528 views. The setup needs no plugins and takes about 15 minutes, by his estimate, and it wasn't even his idea. Somebody showed it to him at the LeWeb conference in 2010, and he has forgotten the name.

Klinger writes about startups and calls himself easy to distract. New email arrives on the left of his screen, in an inbox that is usually empty. If he can deal with it at once, he does. If he can't, he stars it. Either way he archives it, and the starred ones live on in four boxes on the right, built with Multiple Inboxes: to-dos, emails awaiting a reply, work he has delegated, and meetings and flights. "It's hard to lose overview using that setup," he writes.

Two of the four boxes hold nothing that he has to do. They hold what other people owe him, which is the easiest kind of email to lose once you have archived it. If you build only two panels, make one of them [Waiting](#do-not-skip-the-waiting-panel).

(Gmail's menus have changed since 2013, so follow the steps below rather than his.)

## How to set up Gmail multiple inboxes

These steps follow [Google's instructions](https://support.google.com/mail/answer/9694882?hl=en) and need a computer.

1. Open Gmail and click **Settings** at the top right.
2. Next to "Inbox type", choose **Multiple inboxes**.
3. Click **Customize**.
4. For each section, enter a search, such as `is:starred`, and a title under **Section name**.
5. Next to **Maximum page size**, enter how many emails each section should show.
6. Next to **Multiple Inbox position**, choose where the sections appear.
7. Click **Save Changes** at the bottom.

Go back to your inbox to see the new panels. If one is empty, the likely reason is that nothing matches its search yet, which is normal before you have labeled anything. To change a search later, click **Settings** and then **Customize** again.

## The three-panel action dashboard

This version takes about five minutes to build.

| Panel name | Search to paste | What belongs there | An account manager might see |
| --- | --- | --- | --- |
| Action | `is:starred` | Emails only you can deal with | A client's contract changes, a refund to approve |
| Waiting | `label:waiting` | Threads where someone owes you an answer | Legal's view on clause 4, a supplier's quote |
| Read later | `label:read-later` | Newsletters and long reads | A vendor's product update, an industry report |

**Action** needs no preparation, because every Gmail account already has stars.

**Waiting** and **Read later** each need [a label](https://support.google.com/mail/answer/118708?hl=en) before their searches can find anything. Click **Create new label** beside "Labels" in the sidebar, name it, and click **Create**. Make one called `waiting` and one called `read-later`.

Google suggests something close to this itself. Its [Learning Center](https://support.google.com/a/users/answer/9282734?hl=en) describes labels called action, follow-up and later, with an inbox section for each, and a 30-minute triage session every morning.

### Why stars for Action?

You could use an `action` label instead, and Google's version does. Stars are quicker: one click on the message, or `s` on the keyboard, and it shows up in the panel. The Starred view is also easy to reach on your phone, where the panels do not exist. If you already use stars for something else, or you have set up [our label system](/blog/gmail-labels/), make the search `label:action` instead.

## Using the dashboard every day

A dashboard only helps if mail moves through it, and the key habit is archiving. Once an email has a star or a label, it appears in its panel and has no reason to stay in the main inbox as well. Google's own guide to this layout confirms that [an archived email stays in its panel](https://workspace.google.com/blog/productivity-collaboration/because-you-asked-how-create-workflow-dashboard-gmail) for as long as it matches that panel's search.

For each new email, make one move:

- **Nothing to do:** archive it (`e`) or delete it (`#`).
- **You can answer in a couple of minutes:** reply, then archive.
- **It needs real work:** star it (`s`), then archive.
- **You replied and now need an answer:** label it `waiting` (`l`), then archive.
- **Worth reading, no deadline:** label it `read-later`, then archive.

When the work is done, take the star or the label off, and the email drops out of its panel.

The single keys need [Gmail keyboard shortcuts](/blog/gmail-keyboard-shortcuts/) switched on. Google's [full list](https://support.google.com/mail/answer/6594?hl=en) has two more that suit this layout: `` ` `` moves you down to the next section of the page and `~` takes you back up.

### A sample day

| Time | Where you look | What you do |
| --- | --- | --- |
| 9:00, 20 minutes | Main inbox | Sort new mail into the panels |
| 9:20, 40 minutes | Action | Work the list, most urgent first |
| 1:30, 15 minutes | Main inbox, then Waiting | Sort, then chase one overdue reply |
| 4:30, 20 minutes | Main inbox, then Action | Final sort, unstar what is finished |
| Friday, 10 minutes | All three panels | Clear anything that has gone stale |

Adjust the times to your own job. The part to keep is the order: sort first, then work from a panel. If you stop to do each task as you find it, the 20 minutes run out before you have seen everything that came in. For more on the sorting pass, see [email triage](/blog/email-triage/).

On a day of back-to-back meetings, keep the first slot and the last one and let the middle go. Sort at 9:00. At 4:30, sort again and finish one thing from Action. Waiting can hold until Friday. A page you half used is still in order the next morning, because everything you sorted is in its panel.

> In a bad week, sorting is the first thing to go. BearlyMail groups new mail by category and puts it in order of priority before you sit down, so there is less of it to do. [Try BearlyMail free](/login)

## More searches worth a panel

Once the basic three are part of your day, you can swap in others. Each of these uses [official Gmail operators](https://support.google.com/mail/answer/7190?hl=en).

| Panel | Search | Good for |
| --- | --- | --- |
| Outside the company | `is:unread from:(-@example.com) -unsubscribe` | Customers, suppliers and candidates, who may have no other way to reach you. Put your own domain in |
| Key people | `is:unread {from:amy@example.com from:sam@example.com}` | Your manager, your largest client, a cofounder |
| This week's files | `has:attachment newer_than:7d` | Contracts, decks and spreadsheets to review |
| Review requests | `label:review-requests is:unread` | Work that is stuck until you approve it, once [a filter labels it](/blog/engineering-manager-email/) |
| One project | `label:website-relaunch is:unread` | A project with heavy traffic |
| Coming back soon | `in:snoozed` | Checking what you have snoozed |
| A shared address | `deliveredto:billing@example.com` | Mail sent to an address that forwards to you |
| Old starred mail | `is:starred older_than:14d` | Finding tasks you are avoiding, in email that is over two weeks old |

Your job may also suit different names. A product manager could split Action into [Decide and Input](/blog/product-manager-email/), so that a choice only they can make is not buried among requests for facts.

A panel can also match your energy. Label the short, easy replies `easy`, and show `label:easy` for the days when that is all you can face. Jeremy Nagel, who founded BearlyMail, sorts his to-do list the same way:

> "Knowing how much effort is needed is helpful for energy management. If I'm having a low energy day, I can change the filters on my to-do list so I just see 'low spoons' tasks and if I'm firing on all cylinders, I can activate 'eat that frog' mode."
>
> Jeremy Nagel, Founder of BearlyMail

A spoon, in that slang, is a unit of energy, and the frog is the job you least want to do. On a low-spoons afternoon, open the `easy` panel, send four short replies and count that as a session. Four people have their answer.

Before you save a search:

- **Test it in the search box.** If the results look right there, they should look right in the panel.
- **Check what it hides.** `-unsubscribe` keeps bulk mail out. It can also drop an invoice that a supplier's billing software sends with an unsubscribe link at the bottom, so keep reading the main inbox too.
- **Watch for aliases.** Google notes that searching for a person's address also finds their aliases. Put the search in double quotes, as in `"from:john.doe@example.com"`, to match only that address.
- **Expect some Drive mail.** A `from:` search also returns Drive sharing notifications from that person.

For more ways to combine terms, see [Gmail search operators](/blog/gmail-search-operators/).

### Let filters fill the panels

Newsletters can skip the sorting altogether if you [make a filter](https://support.google.com/mail/answer/6579?hl=en) for them:

1. In the search box, click **Show search options** and put the newsletter's address in the "From" field.
2. Click **Create filter**.
3. Check **Apply the label** and choose `read-later`. Check **Skip the Inbox (Archive it)** too.
4. Click **Create filter** again to save it.

New issues then go straight to the Read later panel.

Do this for reading material only. Mail that needs a decision should pass in front of you once, or it can sit in a panel you forget to check. Our [Gmail filter recipes](/blog/best-gmail-filters/) include several that suit this.

## Do not skip the Waiting panel

Klinger gives half of his boxes to other people's work, and there is a good case for copying him. What you owe tends to come back to you, because somebody asks for it. Nobody reminds you about what you are owed, which is how a price you asked for in March gets remembered in May.

A Waiting panel costs one label per sent request. It pays you back the next time your manager asks on a call where that price stands. "I asked on the 3rd and chased on Tuesday" is a better answer than "let me check".

Two habits keep it useful:

1. **Label as you send.** In a new email, click **More options** at the bottom right of the compose window, then **Label**, and pick `waiting`. If you are replying, label the thread straight after you send, because you will not remember to do it later.
2. **Remove the label when the answer arrives.** Open the thread's list of labels (`l`, or the **Labels** icon) and clear `waiting`. Otherwise the panel fills with finished threads and you stop trusting it.

The label stays until you take it off, even after the person replies.

When a thread has sat there too long, write and say what depends on it:

> Hi Sam, I've told the client they will have a number on Thursday, so I need your price by noon on Wednesday. If something is holding it up, let me know and I'll see what I can do.

If you hand out a lot of work, split the panel in two, as Klinger does: one for answers you are waiting for, one for jobs you have delegated. The second needs a label of its own and a search written the same way as `label:waiting`. For other approaches, see [how to track emails you are waiting on](/blog/track-emails-waiting-for-reply/).

## Where Gmail multiple inboxes falls short

**It stays on your computer.** The Gmail app offers [five inbox types](https://support.google.com/mail/answer/18522?hl=en&co=GENIE.Platform%3DAndroid), and Multiple inboxes is not one of them. If you do most of your email on a phone, [Priority Inbox](/blog/gmail-priority-inbox/) is a better fit. It is in the app, and it can have a section for a label you created. Choose the sections on a computer, then check that your phone shows them the way you want.

**It takes the place of your tabs.** You choose [one inbox type at a time](https://support.google.com/mail/answer/18522?hl=en&co=GENIE.Platform%3DDesktop). Moving to Multiple inboxes means leaving the Default layout with its Promotions and Social tabs. If the tabs are what keeps marketing out of your way, the page may feel busier than before.

**Panels are easy to add and easy to ignore.** Google [allows up to five](https://blog.google/products-and-platforms/products/gmail/gmail-inbox-types/), which on one page is a wall of email. If you have not acted on a panel in two weeks, remove it.

**You do the sorting.** The panels show what you have starred and labeled, and nothing decides that for you. If the sorting is the part that wears you out, another panel will not fix it. Send more of the predictable mail to filters, or look at a tool that ranks mail for you. On a work account, your IT team may have to approve that tool first.

## Set it up now, judge it in two weeks

1. Create the labels `waiting` and `read-later`.
2. Turn on **Multiple inboxes** and add the three panels.
3. Star the emails in your inbox that need work from you. Stop at ten for now.
4. Label the threads where you are waiting on someone.
5. Archive the emails you starred or labeled, so that they live only in their panels.
6. Use the dashboard for two weeks before changing any searches.

If that is too much for today, set up the Action panel alone and star what belongs in it. It needs no labels.

If the Action panel keeps growing, the layout is not the problem: you are taking on more than you can finish, and some of those stars need a "no" or a later date. You will find more setups in the [Gmail category](/blog/category/gmail/).

## How BearlyMail gives you the dashboard without the searches

BearlyMail is our own product, an email client that runs in the browser on top of a Gmail, Google Workspace or Microsoft 365 account. Where this page has panels, it has three views: Triage for new mail, Action for your own work, and Follow Up for the answers you are waiting on. Here is the account manager's sample day in it, with deliveries set for 9:00, 1:30 and 4:30.

**9:00.** Triage opens on the high-priority mail, "7 of 52" this morning. The client's contract changes are among the seven. You click "Get on it" to star them and they move to Action, which is all the filing there is. The refund only needs a yes, so you open it, press Reply, edit the suggestion and send. The vendor's product update is with the other newsletters, out of sight until you choose "Show all" in the Priority filter.

**9:20.** "Most urgent first" is done for you. Action puts the highest priority scores on top, and the contract comes first. The score comes from how urgent an email is and how closely it relates to the clients and projects you have described.

**1:30.** The second delivery is in. In Follow Up you find the thread in which you asked legal about clause 4. You had set "Expect a reply within" to 3 days on that reply, and four have gone by. You open it, press Reply, change the last line of the drafted nudge and send it. When legal answers, the thread is in front of you again, and there is no label to clean up.

**4:30.** The last batch. After this, whatever isn't urgent waits for tomorrow. Email that scores 75 or more, or is time-critical, still comes in within minutes.

**Friday.** There are no finished threads to weed out, because an answered one leaves Follow Up by itself. Press Archive All on the newsletters you didn't get to.

Gmail's panels win on two counts. Any search you can write can be a panel, such as this week's files or the mail sent to billing@. And they are free. What they lack is a phone version. BearlyMail has no phone app either, but its views open in a phone's browser. It has no alerts, so the 1:30 slot still needs a place in your calendar.

You get 7 days free without giving a card, which covers one Friday. After that, Starter is $5 a month, which covers 3,000 AI-processed emails.

[Try BearlyMail free](/login)

## Sources

- Klinger, A. (2013). [How to use Gmail more efficiently](https://klinger.io/posts/how-to-use-gmail-more-efficiently). klinger.io.
- Google (2026). [Manage your emails with multiple inboxes](https://support.google.com/mail/answer/9694882?hl=en). Gmail Help.
- Google (2026). [Change your Gmail inbox layout: computer](https://support.google.com/mail/answer/18522?hl=en&co=GENIE.Platform%3DDesktop) and [Android](https://support.google.com/mail/answer/18522?hl=en&co=GENIE.Platform%3DAndroid). Gmail Help.
- Google (2026). [Tips to optimize your Gmail inbox](https://support.google.com/a/users/answer/9282734?hl=en). Google Workspace Learning Center.
- Google (2023). [How to choose the best Gmail inbox type for your needs](https://blog.google/products-and-platforms/products/gmail/gmail-inbox-types/) (the limit of five panels). The Keyword.
- Martin, L. M. (2024). [Because you asked: How to create a workflow dashboard with Gmail](https://workspace.google.com/blog/productivity-collaboration/because-you-asked-how-create-workflow-dashboard-gmail). Google Workspace blog.
- Google (2026). [Refine searches in Gmail](https://support.google.com/mail/answer/7190?hl=en), [Create & manage labels in Gmail](https://support.google.com/mail/answer/118708?hl=en), [Create rules to filter your emails](https://support.google.com/mail/answer/6579?hl=en) and [Keyboard shortcuts for Gmail](https://support.google.com/mail/answer/6594?hl=en). Gmail Help.
