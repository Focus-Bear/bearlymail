---
title: "Gmail Storage Full? How to Free Up Space"
description: "Clean up Gmail storage in the right order: find the biggest emails with one search, empty Trash, and learn whose limit you have hit on a work account."
date: 2026-12-25
category: gmail
keyword: clean up gmail storage
keywords: [gmail storage full, clean up gmail space, free up gmail storage, find large emails in gmail]
imageAlt: "Archive room with metal shelves full of binders and cardboard boxes"
takeaways:
  - "A free Google Account has up to 15 GB, shared between Gmail, Drive, Photos and more. The culprit may not be your email."
  - "On Google Workspace the company shares one pool. Email keeps working when the pool is full, but going over your own limit affects your email at once."
  - "Search `has:attachment larger:10M` first. A few huge emails free more space than thousands of small ones."
  - "Archiving frees nothing, and deleted mail still counts until you empty Trash."
  - "If mail has already stopped, empty Trash and Spam first. That is permanent, so look through both for anything you still need."
faq:
  - q: "What happens when Gmail storage is full?"
    a: "On a personal account you cannot send or receive email, and messages sent to you go back to the sender. You also cannot add files to Drive or back up photos. On Google Workspace it depends: over your own limit, email is affected at once, but when the company's shared total is full, email keeps working. You can still sign in, download and delete."
  - q: "How do I find the largest emails in Gmail?"
    a: "Type has:attachment larger:10M in the Gmail search box to list emails with attachments over 10 MB. Lower the number as you work through them, for example larger:5M. You can narrow the list further with filename:.pdf for PDFs or older_than:2y for mail more than two years old. Then select what you do not need and click Delete."
  - q: "Why is my Gmail storage still full after deleting emails?"
    a: "The usual reason is Trash. Emails you delete keep counting until you click Empty Trash now, or until Gmail removes them after 30 days. If Trash is already empty, wait: Google asks you to allow 48 to 72 hours for the total to catch up when you delete a lot at once. After that, check Drive and Photos."
  - q: "Does archiving emails free up space in Gmail?"
    a: "No. An archived email has only moved from the inbox to All Mail, so it takes up as much space as it did before. You get the space back when you delete an email and then empty Trash. Archive when you want a tidy inbox, and delete when you need the storage."
  - q: "How much storage does a Google Workspace account have?"
    a: "It depends on the plan. At the time of writing (December 2026), Business Starter includes 30 GB per user, Business Standard 2 TB and Business Plus 5 TB. The company shares the total, so one person can use more than that unless an administrator has set a limit. A free personal account gets up to 15 GB for Gmail, Drive and Photos together."
quote: "I rank jobs by how pressing they are and how much good they'd do, divided by the effort. It's a slightly nerdy way to run a life, but it does explain why I'd delete one enormous attachment before I'd touch a thousand tiny emails."
cta:
  heading: "Once there is room, deal with what arrives"
  text: "BearlyMail is an email client that works with your Gmail account. New mail gets a priority score, and whatever can wait arrives in two, three or four batches a day. Your mail stays in your Google account, so the same storage limit still applies."
  inline: "BearlyMail will not free up storage. That takes the deleting described above. What it does is sort new mail into categories, so bulk messages are grouped together instead of scattered through your day."
---

To clean up Gmail storage fast, search `has:attachment larger:10M`, delete the emails you do not need, then empty Trash and Spam. Trash counts toward your limit until it is emptied, so skipping that last step leaves you exactly where you started. If you are still over, the space is probably being used by Drive or Google Photos, because all three share one allowance.

Work through the steps below in order. You can stop deleting as soon as you have marked enough to go, but always finish with step 4. Nothing is freed until Trash is empty. If you have five minutes, do steps 2 and 4 only. On a work account, find out [whose limit was reached](#on-a-work-account) first, because deleting your own mail may not fix it.

## What happens when Gmail storage is full

### On a work account

Google Workspace storage is [shared across the company](https://knowledge.workspace.google.com/admin/storage/google-workspace-storage-faq-for-admins), and an administrator can also give each person a limit. What stops depends on which of the two was reached:

| What is full | What stops |
| --- | --- |
| Your own limit | At once: new Drive files, new Docs and Sheets, and Meet recordings. [Sending and receiving email is affected too](https://knowledge.workspace.google.com/admin/storage/set-storage-limits-for-your-users) |
| The company's total | Email keeps working. New Drive files, new Docs and Meet recordings stop when the company is 25% over, or after 14 days over, whichever comes first |

Either way, write to your administrator before you start deleting work email. They can see which people and shared drives use the most, and they can raise your limit if they set it too low. You could send this:

> Gmail says my storage is full. Is that my own limit or the company's total? If it is mine, could you raise it while I clear out large attachments? I will leave contracts and client files alone until you tell me how long we have to keep them.

### On a personal account

Fix this today if you can. According to [Google](https://support.google.com/mail/answer/6374270?hl=en), once you hit the limit:

- you cannot send or receive email, and anything sent to you bounces back to the sender
- you cannot upload files to Drive or create new ones there
- you cannot back up photos and videos to Google Photos

You can still sign in, read, download and delete. If an account stays over its limit for two years, Google [may delete content](https://support.google.com/googleone/answer/9312312?hl=en), and says it gives at least three months' notice first.

### If mail has already stopped

Do [step 4](#step-4-empty-trash-and-spam) first. Google calls emptying Trash and Spam the quickest way to recover space. Then delete one or two emails with very large attachments, empty Trash again, and work through the other steps once mail is moving.

If you are waiting on something important, such as a signed contract or a customer's order, call the sender or write from another account, because a full Gmail account cannot send the warning itself.

## Step 1: See what is using the space

Open Google's [storage manager](https://one.google.com/storage/management) and look at the split between Gmail, Drive and Photos before you delete a single email. On a work account, look for the storage bar in Drive, which [appears when your administrator has set a limit](https://knowledge.workspace.google.com/admin/storage/set-storage-limits-for-your-users).

A free account has up to 15 GB in total. These all draw on it:

| Counts toward your limit | Does not count |
| --- | --- |
| Emails and attachments, including Spam and Trash | Files others own in "Shared with me" |
| Files you own in Drive | Photos backed up in Storage saver or Express quality before June 1, 2021 |
| Photos and videos you back up now, at any quality | Google Docs, Sheets and Slides files last edited before June 1, 2021 |
| Meet recordings | |
| Android device backups and WhatsApp backups | |

Workspace counts a little differently. Shared drives count toward the company's total, WhatsApp backups do not, and Docs, Sheets and Slides files count if they were [created or edited after May 2, 2022](https://knowledge.workspace.google.com/admin/storage/google-workspace-storage-faq-for-admins).

Say Drive is using 11 GB, most of it meeting recordings, and Gmail 2 GB. An evening spent deleting email would be wasted, and removing a few old recordings would solve it. If Gmail is the big number, carry on.

## Step 2: Find the largest emails first

One message with a 20 MB attachment takes as much room as 400 messages of 50 KB each, so go for size and ignore the number of emails.

1. Click the Gmail search bar.
2. Type `has:attachment larger:10M` and press Enter.
3. Check the box next to each email you do not need.
4. Click **Delete**.

Deleting from the list removes the whole conversation. If a thread matters and only one message in it is heavy, open the thread, click **More** next to Reply on that message, and choose [**Delete this message**](https://support.google.com/mail/answer/7401?hl=en). The rest stays.

Then lower the number and repeat. These searches use [Gmail's official operators](https://support.google.com/mail/answer/7190?hl=en):

| Search | What it finds |
| --- | --- |
| `has:attachment larger:10M` | The heaviest emails |
| `larger:5M older_than:1y` | Big emails you have probably finished with |
| `older_than:2y has:attachment` | Old attachments of any size |
| `filename:.pdf larger:5M` | Large PDFs |
| `from:me has:attachment larger:5M` | Files you sent, which you likely still have elsewhere |
| `category:promotions larger:1M` | Image-heavy marketing |

The `from:me` search is easy to overlook. Every attachment you send is also stored in your own mailbox, and the original is often still on your computer. Delete these one message at a time if you want to keep the replies.

### Save what you need before you delete

An attachment goes when its email goes. Before deleting anything with a signed contract, an invoice or a tax document, open it and download the file to your computer or an external drive. Saving it to Google Drive will not help, because Drive uses the same allowance. If the file belongs to your company, ask where records like that are kept.

If you are not sure about an email, leave it and move to the next.

## Step 3: Delete old bulk mail in one go

After the big attachments, volume is next. Old promotions and social alerts are the safest things to remove in bulk.

1. Search `category:promotions older_than:1y`.
2. Read the first page of results. Then run the search once more with `(invoice OR renewal OR credit)` added, because a supplier's billing email can land in Promotions.
3. Check the box at the top left to select the page, then follow the link that [extends the selection to every match](https://support.google.com/mail/answer/7401?hl=en).
4. Click **Delete**.

Repeat with `category:social older_than:1y`. Go slower with two other categories. `category:forums` can hold a team or client list, and `category:updates` is where Gmail puts confirmations and statements you may want for your records. If your work account has no tabs, go by sender instead, for example `from:notifications@github.com older_than:1y`.

To protect starred mail, add `-is:starred` to the search. It is not a perfect shield. Gmail matches single messages and then shows whole conversations, so a thread with one starred message and one unstarred message can still appear.

Tidying the inbox itself is a separate job. See [how to clean up your Gmail inbox](/blog/clean-up-gmail/) when storage is no longer urgent.

## Step 4: Empty Trash and Spam

This is the step that gives you the space back.

**Trash:**

1. In the left menu, click **More**, then **Trash**.
2. Scan the list for anything you deleted by accident. Then search `in:trash newer_than:30d`. You have been deleting old mail, so a recent message there may have gone with an old thread. To rescue one, check it, click **Move to** and choose a place.
3. Go back to **Trash** and click **Empty Trash now**.

**Spam:**

1. In the left menu, click **More**, then **Spam**.
2. Glance through for real mail. If you find some, select it and click **Not spam**.
3. Click [**Delete all spam messages now**](https://support.google.com/mail/answer/1366858?hl=en).

**There is no undo here.** Emails removed from Trash cannot be recovered. If you are nervous, wait a day between deleting and emptying. Mail left in Trash is removed automatically after up to 30 days in any case.

Your storage total should move soon afterward, but Google says to allow [48 to 72 hours](https://support.google.com/mail/answer/6374270?hl=en) when you delete a lot at once. If the number has not changed, give it time before you delete more.

## Step 5: Check Drive, Photos and backups

If Gmail is clean and you are still short of space:

- **Drive:** click **Storage** in the left menu to list your files from largest to smallest. Meeting recordings, video and old exports are the ones to look for. Delete what you do not need, then empty Drive's own trash. Ask before you remove a file that colleagues use.
- **Photos and phone backups, on a personal account:** look for long videos in Photos and empty its trash too. In the storage manager, remove backups for phones you no longer own.
- **WhatsApp on Android, on a personal account:** go to **Settings** > **Chats** > **Chat backup** in WhatsApp and turn off **Include videos**, then back up again. Do not delete the backup itself to save space. Google warns that it is permanent, and you could lose your chat history if you change phones before making a new one.

## How to stop Gmail filling up again

You do not need a monthly project. Three habits cover most of it:

1. **Send links for big files.** Share a Drive link and the file is stored once, instead of once in Drive and again in your Sent mail. Gmail already swaps in a Drive link for attachments over [25 MB](https://support.google.com/mail/answer/6584?hl=en) on personal accounts.
2. **Unsubscribe while you delete.** If a sender turns up again and again in your searches, stop the mail at the source. [Unsubscribing safely](/blog/how-to-unsubscribe-from-emails/) shows how.
3. **Run two searches twice a year.** `has:attachment larger:10M` and `category:promotions older_than:1y` are enough to catch most of the build-up.

Whether to delete everyday mail as you go is a separate question. Most ordinary emails are too small to matter for storage, so archiving them is fine. We compare the two in [archive vs delete](/blog/archive-vs-delete-email/).

<!-- cta -->

## When paying for storage makes sense

If you have been through the steps above and are still near the limit, you may just own more than the plan holds. A small fee may then be a better deal than an hour of cleanup every month.

At the time of writing (December 2026):

- **Google Workspace** plans add [30 GB per user on Starter, 2 TB on Standard and 5 TB on Plus](https://workspace.google.com/pricing) to the company's pool. If you run a business from a free Gmail account, they also include a custom business email address.
- On a personal account, Google One has a **Basic plan with 100 GB**, and in some countries a **Standard plan with 200 GB**. Plans and prices depend on where you live, so check the [plans page](https://one.google.com/about/plans) from your own account.
- In the US, **Google AI Plus** is listed at [US$4.99 a month with 400 GB](https://gemini.google/us/subscriptions/?hl=en), and includes Gemini features in Gmail.

Clean up before you pay. The large-attachment search takes five minutes and may settle the question.

If you are tempted by a third-party cleaning app, read [our comparison of Gmail cleanup apps](/blog/best-app-to-clean-up-gmail/) first. A work account may need your IT team's approval before you can connect one. The searches in this article are free and do not give anyone else access to your mail.

## The 15-minute version

1. Open the [storage manager](https://one.google.com/storage/management) and confirm Gmail is the problem. On a work account, ask your administrator whose limit it is.
2. Search `has:attachment larger:10M`. Save what matters, delete the rest.
3. Search `category:promotions older_than:1y`. Read the first page, then select every match and delete.
4. Check Trash and Spam for real mail, then empty both.
5. Look at your storage total again in three days.

<!-- quote -->

For the rest of our Gmail guides, see the [Gmail category](/blog/category/gmail/).

## Sources

- Google (2026). [Manage your storage in Drive, Gmail & Photos](https://support.google.com/mail/answer/6374270?hl=en). Gmail Help.
- Google (2026). [How your Google storage works](https://support.google.com/googleone/answer/9312312?hl=en). Google One Help.
- Google (2026). [Google Workspace storage FAQ for admins](https://knowledge.workspace.google.com/admin/storage/google-workspace-storage-faq-for-admins) and [Set storage limits for your users](https://knowledge.workspace.google.com/admin/storage/set-storage-limits-for-your-users). Google Workspace Help.
- Google. [Storage manager](https://one.google.com/storage/management). Google One (you need to sign in).
- Google (2026). [Refine searches in Gmail](https://support.google.com/mail/answer/7190?hl=en), [Delete messages in Gmail](https://support.google.com/mail/answer/7401?hl=en), [Report spam in Gmail](https://support.google.com/mail/answer/1366858?hl=en) and [Send attachments with your Gmail message](https://support.google.com/mail/answer/6584?hl=en) (size limits). Gmail Help.
- Google (2026). [Google AI subscriptions, US](https://gemini.google/us/subscriptions/?hl=en), [Google One plans](https://one.google.com/about/plans) and [Google Workspace pricing](https://workspace.google.com/pricing).
