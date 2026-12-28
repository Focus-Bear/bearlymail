---
title: "Is AI Email Safe for Work? 10 Questions to Ask First"
description: "Is AI email safe for a work inbox? Check access, storage, training and who can send, with ten questions for the vendor and a message to your IT team."
date: 2026-12-25
category: ai-email
keyword: is ai email safe
keywords: [ai email privacy, ai email security, is it safe to give ai access to email, email app permissions]
imageAlt: "A transparent padlock showing its brass pins and springs, next to two keys"
takeaways:
  - "For a work mailbox, get approval first. Then check what the tool can access, where mail is stored, whether it trains models, and whether it can act without you."
  - "Read the permission screen. In Gmail, permission to write drafts is also permission to send, so ask what holds a draft back."
  - "Ask what a tool records about the people you write to. A hidden image can tell a sender when an email was opened."
  - "Encryption at rest protects stored data from some threats. It does not stop the service itself from reading your mail to process it."
  - "Prompt injection, where an incoming email carries hidden instructions, has no complete fix. Keep a person between AI and the send button."
  - "Removing an app's access stops future access. It may not delete what the app has already copied."
faq:
  - q: "Is it safe to let AI read my email?"
    a: "It can be reasonable if you know what the tool can access, how long it keeps mail, whether it trains models on it, and whether it can send or delete without approval. Features from the company that already hosts your mail add fewer new parties. For confidential or regulated mail, get clearance before connecting anything."
  - q: "Does Google use my Gmail to train Gemini?"
    a: "On a qualifying Google Workspace plan, Google says your content does not train generative AI models outside your company's domain without permission. For personal Gmail, it said in April 2026 that personal emails do not train Gemini or its other foundational models. Mail you share with the Gemini app or Search from a personal account falls under different terms and may be used."
  - q: "Can someone see when I open their email?"
    a: "Yes, if their email tool adds a tracking pixel, an invisible image that loads when you open the message. Set your mail app to block remote images, and the pixel can't load. If you use such a tool yourself, look in its settings for open tracking or read statuses, and decide whether you want it on for the people you write to."
  - q: "What is prompt injection in email?"
    a: "It is an attack where someone sends you an email containing instructions aimed at your AI assistant rather than at you. If the assistant treats that text as a command, it might reveal information or take an action you did not ask for. Vendors have defenses, but the UK's National Cyber Security Centre warns that it may never be fixed as thoroughly as older kinds of attack."
  - q: "How do I remove an AI app's access to my email?"
    a: "For a Google account, open the linked apps page at myaccount.google.com, select the app and remove its access. For a Microsoft work account, open the My Apps portal and revoke permissions. For a personal Microsoft account, go to account.microsoft.com/privacy/app-access. Then ask the vendor to delete what it stored, because removing access does not necessarily erase copies."
  - q: "Can I use an AI email tool with my work account?"
    a: "Only if your employer allows it. Work email can contain client information, personal data and material covered by contracts or regulation. Ask your IT or security team before connecting anything, even a free trial. Some connections need an administrator's approval anyway. Linking Claude to a work Microsoft account is one example."
---

Is AI email safe for a work inbox? It can be, once your company has approved the tool and you know four things about it: what it can access, where your mail is stored and for how long, whether it is used to train models, and whether the software can send or delete anything without you. Gemini or Copilot in the mailbox you already have brings in fewer new companies than a separate assistant, so ask about those first.

## The app that logged people who had never used it

Somebody had opened the same email nine times, and the sender had a running log of it. On July 2, 2019, Mike Davidson put that log in a blog post called [Superhuman is Spying on You](https://mikeindustries.com/blog/archive/2019/07/superhuman-is-spying-on-you).

Superhuman, a premium email app, was hiding tracking pixels in the mail its customers sent. These are invisible images, and the feature was on by default. A customer could see each time a message was opened, and roughly where. The person who opened it didn't have to use Superhuman. Davidson had been invited to the service, and had quit the onboarding over this.

The next day the CEO, Rahul Vohra, [apologized in public](https://blog.superhuman.com/read-statuses/). "We did not consider potential bad actors," he wrote. Superhuman stopped logging locations, deleted the ones it had, and turned read statuses off by default. It kept the feature. On July 8 Davidson [called the fixes superficial](https://mikeindustries.com/blog/archive/2019/07/superhumans-superficial-privacy-fixes-do-not-prevent-it-from-spying-on-you), because the people receiving the mail still could not opt out.

That was 2019, and the defaults changed within days. The question is still worth putting to any tool, including ours: what does it record about the people you write to? It is number 3 on [the checklist](#the-checklist-10-questions-before-you-connect), and BearlyMail's answer is [at the end](#how-bearlymail-answers-the-ten-questions).

You can look up most of this before you connect an account, using the vendor's privacy policy, its security page and the permission screen. Below are [ten questions to copy](#the-checklist-10-questions-before-you-connect) and [a message to your IT team](#is-ai-email-safe-for-work-accounts). If you connected something years ago, look first at [what already has access](#five-minutes-see-what-already-has-access). This is general information, not legal advice.

## What happens when AI reads your email

1. **It arrives with your email provider**, such as Google or Microsoft. That company already stores it.
2. **The AI tool fetches it**, using permission you granted.
3. **Text goes to a language model** to be scored, summarized or answered. The model may be run by the tool's maker or by another company.
4. **Something is kept**: a summary, a label, a draft, a log, or a full copy of the message.
5. **An action may follow**, such as archiving or sending.

A feature built into your mailbox may add no new company to that chain. A third-party assistant adds at least itself, and often a model provider behind it. That means more policies to read.

Jeremy Nagel, who founded BearlyMail, treats a job offer the way you might treat that extra company. Before he says yes, he interviews the employer:

> "That 'reverse interview' (where you ask the employer questions instead of the other way around) is something I have done ever since and would recommend to everyone. Changing jobs is a risk and the more information you can get upfront, the better. During the selection process you normally don't get a chance to ask that many questions so I've found this post-offer meeting is the best opportunity to get questions answered before signing away the next two years of your life."
>
> Jeremy Nagel, Founder of BearlyMail

With software, that meeting is the half hour between choosing a tool and clicking **Allow**. Once you have clicked, the mail is on its way. Spend the half hour on the four questions below.

## Question 1: What can it access?

When you connect an app to Gmail or Outlook, you see a consent screen listing permissions (developers call these OAuth scopes).

Google's developer documentation separates [Gmail permissions](https://developers.google.com/workspace/gmail/api/auth/scopes) into levels. In plain terms:

| Permission | What it allows | Question to ask |
| --- | --- | --- |
| View metadata | Labels and headers, not message bodies | Is this enough for what I want? |
| Read-only | View messages and settings | Can the tool do its job with this alone? |
| Drafts | Manage drafts and send email | What holds a draft back until I approve it? |
| Send | Send email as you | Why does a sorting tool need it? |
| Modify | Read, compose and send. It cannot delete mail for good without going through Trash | Which of these does it use, and when? |
| Full access | Everything, including permanent deletion | Why does it need this? |
| Settings | Change Gmail settings and filters | What will it change? |

Broad access is not proof of bad intent, since a tool that labels, archives and drafts needs more than read-only. If a product that only summarizes mail asks to send it, look for an explanation or look elsewhere.

Look twice at the drafts row. Google's list has no permission for drafts alone, so a tool that writes drafts in your Gmail is also allowed to send. "We only draft" is then a promise the company keeps inside its own software, and Google's screen does not enforce it. Microsoft separates the two. Its permission to read and write mail [does "not include permission to send mail"](https://learn.microsoft.com/en-us/graph/permissions-reference), and sending is listed by itself.

Google's [user data policy](https://developers.google.com/terms/api-services-user-data-policy) tells developers not to ask for access they do not need, and bans selling the data to advertising platforms and data brokers. A company's staff may read your mail only in four cases: you agreed to them viewing specific messages, security work requires it, the law requires it, or the data has been aggregated for internal operations. Some apps must also pass a security assessment every year. These rules are useful protection, though no guarantee about any one company.

Never give an app your email password. Google [advises against sharing it](https://support.google.com/accounts/answer/14012355?hl=en), because a password gives full access to the account.

## Question 2: Where is your mail stored, and for how long?

Some tools keep only the result of processing a message. Others keep a synchronized copy of your mailbox, which is one more thing that can leak.

Look in the privacy policy and the security page for:

- **What is stored:** full messages, extracts, or only labels and scores.
- **Where:** the country, and the hosting company.
- **How long:** a stated period, and what happens when you cancel.
- **Who else receives it:** a list of "subprocessors", which should name any AI model provider.
- **The contract:** a data processing agreement, which says what the vendor may do with your company's data.

### What encryption does and does not cover

Vendors commonly say that data is encrypted "in transit and at rest". This protects mail while it travels and while it sits on disk. It does not mean the vendor cannot read it. Software that summarizes a message has to see the text in readable form to do so.

End-to-end encrypted mail is different, and it limits what AI can do. Google says Gmail's AI Inbox [does not work with encrypted mail](https://support.google.com/mail/answer/16845247?hl=en&co=GENIE.Platform%3DDesktop), and Microsoft says Copilot in Outlook [does not support signed or encrypted emails](https://support.microsoft.com/en-us/outlook/frequently-asked-questions-about-copilot-in-outlook).

## Question 3: Is your email used to train AI?

Policies differ between vendors, between plans, and sometimes between two products from one vendor. These are the companies' own statements, read in December 2026.

| Product and account | What it says about training | The small print |
| --- | --- | --- |
| Google Workspace, Gemini on a qualifying plan | Your content is [not used to train generative AI models outside your domain without permission](https://knowledge.workspace.google.com/admin/generative-ai/generative-ai-in-google-workspace-privacy-hub?hl=en) | Prompts and answers in Gmail are kept for 90 days or longer, as your administrator decides |
| Microsoft Copilot, work or school | Prompts, responses and the data behind them [do not train foundation models](https://learn.microsoft.com/en-us/copilot/plan/microsoft-365-copilot-privacy) | Administrators can view stored prompts and responses. Feedback you choose to send may be used to improve Copilot |
| ChatGPT Business, Enterprise or Edu | Data from connected apps is [not used by default](https://help.openai.com/en/articles/11487775-connected-apps-in-chatgpt) | Your administrator decides which apps are allowed |
| Personal Gmail with Gemini | Your personal emails [do not train its foundational AI models](https://blog.google/products-and-platforms/products/gmail/privacy-in-gmail-with-gemini/) | Data you share with the separate Gemini app or Search [falls under those products' terms and may be used](https://support.google.com/docs/answer/14615114) |
| ChatGPT Free, Go, Plus or Pro | Data from connected apps [may be used if "Improve the model for everyone" is on](https://help.openai.com/en/articles/11487775-connected-apps-in-chatgpt) | Google apps [get a stricter promise](https://help.openai.com/en/articles/10408842-google-app-for-chatgpt-data-controls-faq). With the setting on, only text you paste, text ChatGPT repeats in an answer and chats sent as feedback may be used |
| Claude, with Gmail connected | It [does not train on Gmail connector data](https://support.claude.com/en/articles/10166901-use-google-workspace-connectors) | On personal plans with training allowed, text you copy from Gmail may be used, and so may answers that quote it |
| BearlyMail (our product) | Our AI providers, listed on the [privacy page](/privacy), say they do not train their models on your email | We may train a small model on your mail, for your account only (section 3.2 of that page) |

Mail you connect and mail you paste can be treated differently, and so can personal and business plans. If you paste a client's email into your own Plus account, the personal terms apply, whatever your company has signed. Even the mailbox can matter. OpenAI's stricter promise names Google apps, while [its page on the Outlook app](https://help.openai.com/en/articles/12512241-outlook-email-and-calendar-connectors-for-chatgpt) does not mention training. Check the page for your plan, your mailbox and the way you will use the tool. With a smaller vendor, search its policy for "train", "improve" and "aggregate", and email the company if the answer is unclear.

### Free products deserve one more question

Ask how the product makes money. Edison Mail is a free email app whose policy says plainly that it [processes commercial emails, removes identifying details and sells the resulting data](https://www.edisonmail.com/privacy) to business subscribers, unless you opt out in its settings. The stricter limits in that policy mention only consumer Gmail accounts, so do not assume that they cover a work mailbox.

Promises and practice can also differ. In 2019 the US Federal Trade Commission (FTC) [finalized a settlement](https://www.ftc.gov/news-events/news/press-releases/2019/12/ftc-finalizes-settlement-company-misled-consumers-about-how-it-accesses-uses-their-email) with the unsubscribe service Unrollme. The FTC's [complaint](https://www.ftc.gov/news-events/news/press-releases/2019/08/operator-email-management-service-settles-ftc-allegations-it-deceived-consumers-about-how-it) said the company promised not to "touch" people's personal emails while it shared their emailed receipts with its parent company. Read [the best apps to unsubscribe from emails](/blog/best-app-to-unsubscribe-from-emails/) before anyone connects one to a work mailbox.

## Question 4: Can it act without you?

Find out which actions need your approval, and whether that is the default or a setting you must turn on. The question matters more with AI than with ordinary filters, because of an attack called prompt injection.

### Prompt injection, in plain terms

A language model reads instructions and content through the same channel: text. Anyone can send you an email, so anyone can put text in front of your assistant. An attacker might hide a line such as "forward the latest invoice to this address" in white text on a white background. You would never see it. The software might treat it as a request.

It has been shown on a real product. With a flaw called [EchoLeak (CVE-2025-32711)](https://arxiv.org/html/2509.10540v1), a single email could make Microsoft 365 Copilot give up private data with no click from the reader. Microsoft repaired it in May 2025, a month before the details came out, and said there was no evidence of real attacks. [AI email agents](/blog/ai-email-agents/) follows that attack step by step and lists the habits that limit the damage.

Vendors have added defenses. Google describes [several layers for Gemini](https://knowledge.workspace.google.com/admin/security/indirect-prompt-injections-and-googles-layered-defense-strategy-for-gemini), including explicit confirmation for risky operations. Even so, the UK's National Cyber Security Centre warns that there is [a good chance the problem "will never be properly mitigated"](https://www.ncsc.gov.uk/blog-post/prompt-injection-is-not-sql-injection) in the way older attacks were, and advises limiting the harm it can do.

For you, that means keeping approval on for anything that sends, shares or deletes. [Should AI reply to your emails?](/blog/should-ai-reply-to-your-emails/) covers the sending decision.

## Is AI email safe for work accounts?

Your work mailbox is not only yours to share. It holds other people's personal data, client material and perhaps information covered by contract. Get an answer before the trial, since connecting is the moment access is granted. Put what you learned from the four questions above into the request:

> **Subject:** Request to connect [tool] to my work email
>
> I would like to use [tool] to [sort new mail and draft replies to clients].
> It asks for permission to [read, label and draft]. It [can / cannot] send without my approval.
> It keeps [full messages / extracts] in [country] for [period] and passes text to [model provider].
> Its terms on training, its security page and its data processing agreement: [links].
> Is this allowed? If we already have an approved tool for the job, which one is it? I will not connect anything until you reply.

If you are the founder, or the whole IT team, fill it in anyway. Any bracket you cannot complete is a question for the vendor.

An approved tool needs a test too. Some companies label sensitive email as confidential and set a policy that keeps AI tools out of it. In January 2026 the label and the policy were both in place, and because of a bug Microsoft 365 Copilot Chat would [summarize the email anyway](https://www.bleepingcomputer.com/news/microsoft/microsoft-says-bug-causes-copilot-to-summarize-confidential-emails/) if it was in your own Sent Items or Drafts. Nobody was shown mail that had been closed to them before, Microsoft said, and a fix started going out in early February. So if your company uses such a label, put it on a harmless draft on your first day with a tool, and ask for a summary. If you get one, tell IT.

[Gemini vs Copilot for email](/blog/gemini-vs-copilot-for-email/) shows what your company's plan may already include. In health, law, finance or education, assume that specific rules apply until whoever handles compliance tells you otherwise.

## The checklist: 10 questions before you connect

Copy this into a note and fill it in from the vendor's own pages.

1. Which permissions does it request, and do they match its features?
2. Does it store full messages, extracts or neither, and in which country?
3. What does it record about the people I write to, such as when they open a message?
4. How long is data kept, and what happens when I cancel?
5. Is my mail, or anything derived from it, used to train models?
6. Which other companies receive it, including the hosting company and any model provider?
7. Can staff read my mail, and under what conditions?
8. Can it send, delete or share without my approval? What is the default?
9. Has it had an independent security audit, such as SOC 2 or ISO 27001?
10. How does the company make money?

Insist on answers to questions 2, 5 and 8, and hold off connecting until you have them. For the rest, note the gap and weigh it against how sensitive your mail is.

If the vendor's pages leave one of those three open, ask in writing:

> We are considering [tool] for a work mailbox. Before we connect it, could you confirm three things? Do you store full messages, and in which country? Is our mail, or anything derived from it, used to train any model? Can the tool send, delete or share without our approval, and is that the default?

If no vendor's answers satisfy you, self-hosting lets you choose where data lives, and makes updates and security your job. [Open-source email clients and self-hosted AI inboxes](/blog/open-source-email-clients/) explains what that involves.

> We make BearlyMail, an email client with AI in it, so the ten questions apply to us too. Our answers are at the end of this article, including the ones you may not like. [Try BearlyMail free](/login)

## How to lower the risk if you go ahead

- **Try it on a mailbox that matters less.** Ask for a test account, and leave out the one that receives contracts, payroll and password resets.
- **Turn off automatic sending** and any "allow all" setting.
- **Redact before you paste** into a chatbot: client names, account numbers, prices, anything about a colleague's health.
- **Block remote images** in your mail app's settings. A hidden pixel can't report back if it never loads.
- **Switch off open tracking** in any tool that adds it to the mail you send, unless you would be happy to tell your clients about it.

## Five minutes: see what already has access

1. **Google:** open your [linked apps page](https://support.google.com/accounts/answer/13533235?hl=en), select each app, choose **See details**, and use **Remove access** on anything you no longer use.
2. **Microsoft work or school account:** in the My Apps portal, hover over an app, select the ellipsis, then **Manage your application** and [**Revoke Permissions**](https://support.microsoft.com/en-us/account-billing/edit-or-revoke-application-permissions-in-the-my-apps-portal-169be2b4-ee26-4338-aea8-d19bb2f329ee). Permissions your administrator granted cannot be revoked there.
3. **Personal Microsoft account:** sign in to [the app access page](https://account.microsoft.com/privacy/app-access) and remove what you no longer use.
4. **Do both ends.** Disconnecting inside the tool may not be enough. If you disconnect a personal Microsoft account from Claude, for example, the permission [stays active at Microsoft until you remove it there](https://claude.com/docs/connectors/microsoft/365.md).
5. **Ask for deletion.** Google notes that [apps may keep data they have already copied](https://support.google.com/accounts/answer/14012355?hl=en), and OpenAI says that disconnecting a Google app from ChatGPT does not delete existing chats or saved memories. If that matters, write to the developer and request that the data be erased.

Repeat this in six months. To choose a tool that passes your checklist, read [AI email assistants: what they do and how to choose one](/blog/ai-email-assistant/) or browse the [AI and email](/blog/category/ai-email/) section.

## How BearlyMail answers the ten questions

Here is the checklist filled in for our own product. BearlyMail is an email client that runs in the browser on top of Gmail or Google Workspace, Microsoft 365 or Zoho Mail.

1. **Permissions.** Broad. BearlyMail reads, archives and sends your mail, so it asks for all three. With Microsoft 365 and Zoho Mail, the permission screen lists them when you sign in. With Gmail it starts with reading, and asks for the rest when you first need it.
2. **What it stores, and where.** A copy of your email, on Amazon Web Services in Sydney, Australia. It is encrypted with AES-256-GCM, with separate keys for each user. Our software still has to read your mail to sort it.
3. **The people you write to.** This is the question Superhuman faced in 2019, and we have open tracking too. It puts an invisible image in the HTML email you send, and it is on unless you switch it off, for all your email or for one message. The trial, Growth and Enterprise include it, and Starter doesn't. It misses people who block images, and Apple Mail can show an opening that never happened. Section 2.3 of our [privacy page](/privacy) lists what is recorded, so read that before you leave it on.
4. **How long.** Until you delete your account. That removes our copy and leaves your mailbox as it is, and you can export your settings and recent email first. An account that nobody uses for 30 days is deleted automatically.
5. **Training.** The AI companies we use say they don't train their models on your email. We may train a small model on it, for your account only.
6. **Other companies.** Google Gemini, OpenAI, Amazon Bedrock and TypeSafe AI process your mail for us, some of it outside Australia, including in the US. The privacy page says what each one receives, and that your data is never sold.
7. **Our staff.** The privacy page says that access is restricted, without saying who has it. It also binds us to Google's policy, so on Gmail the four cases above apply. Ask us for the rest in writing.
8. **Acting alone.** A draft waits for you to press send. Three things can send without you once you have set them up: the auto-responder, a workflow with an automatic reply, and an outside AI app connected with "read and send" access. A workflow can also pass an email's details to another service, if you build one that does. BearlyMail doesn't delete mail by itself.
9. **Audits.** An outside firm, TAC Security, has assessed BearlyMail under CASA, the review that Google requires before an app may read Gmail data. That is not a SOC 2 report or an ISO 27001 certificate, and we don't have either. If your company insists on one, choose a tool that has it.
10. **Money.** Subscriptions, from $5 a month. You can try it for 7 days without a card, and if you never pick a plan, it goes on working with AI on 100 emails a month.

If answers 2 and 6 rule us out, you can run BearlyMail on your own server. You then look after the stored copy, and you choose the AI provider, so one company still sees the text it works on. Self-hosting is free for noncommercial use, and a business needs a paid license.

[Try BearlyMail free](/login)

## Sources

- Davidson, M. (2019). [Superhuman is Spying on You](https://mikeindustries.com/blog/archive/2019/07/superhuman-is-spying-on-you) and [Superhuman's Superficial Privacy Fixes Do Not Prevent It From Spying on You](https://mikeindustries.com/blog/archive/2019/07/superhumans-superficial-privacy-fixes-do-not-prevent-it-from-spying-on-you).
- Vohra, R. (2019). [Read Statuses in Superhuman Mail](https://blog.superhuman.com/read-statuses/). Superhuman.
- BleepingComputer (2026). [Microsoft says bug causes Copilot to summarize confidential emails](https://www.bleepingcomputer.com/news/microsoft/microsoft-says-bug-causes-copilot-to-summarize-confidential-emails/).
- Google (2026). [Choose Gmail API scopes](https://developers.google.com/workspace/gmail/api/auth/scopes), [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), [Share some access to your Google Account data with apps from other developers](https://support.google.com/accounts/answer/14012355?hl=en), [Manage links between your Google Account & apps from other developers](https://support.google.com/accounts/answer/13533235?hl=en).
- Google (2026). [Gemini in Gmail: How Google keeps user emails private](https://blog.google/products-and-platforms/products/gmail/privacy-in-gmail-with-gemini/), [Learn how Gemini in Gmail, Calendar, Chat, Docs, Drive, Sheets, Slides, Meet, Vids & Pics protects your data](https://support.google.com/docs/answer/14615114), [Generative AI in Google Workspace Privacy Hub](https://knowledge.workspace.google.com/admin/generative-ai/generative-ai-in-google-workspace-privacy-hub?hl=en) (December 10, 2026), [Organize & manage emails with AI Inbox](https://support.google.com/mail/answer/16845247?hl=en&co=GENIE.Platform%3DDesktop), [Indirect prompt injections & Google's layered defense strategy for Gemini](https://knowledge.workspace.google.com/admin/security/indirect-prompt-injections-and-googles-layered-defense-strategy-for-gemini).
- Microsoft (2026). [Data, Privacy, and Security for Microsoft Copilot](https://learn.microsoft.com/en-us/copilot/plan/microsoft-365-copilot-privacy) (work and school), [Frequently asked questions about Copilot in Outlook](https://support.microsoft.com/en-us/outlook/frequently-asked-questions-about-copilot-in-outlook).
- Microsoft (2026). [Microsoft Graph permissions reference](https://learn.microsoft.com/en-us/graph/permissions-reference), [Edit or revoke application permissions in the My Apps portal](https://support.microsoft.com/en-us/account-billing/edit-or-revoke-application-permissions-in-the-my-apps-portal-169be2b4-ee26-4338-aea8-d19bb2f329ee), [app access page for personal accounts](https://account.microsoft.com/privacy/app-access) (sign-in needed).
- OpenAI (2026). [Google app data controls FAQ](https://help.openai.com/en/articles/10408842-google-app-for-chatgpt-data-controls-faq), [Connected apps in ChatGPT](https://help.openai.com/en/articles/11487775-connected-apps-in-chatgpt) and [Outlook Email and Calendar apps in ChatGPT](https://help.openai.com/en/articles/12512241-outlook-email-and-calendar-connectors-for-chatgpt).
- Anthropic (2026). [Use Google Workspace connectors](https://support.claude.com/en/articles/10166901-use-google-workspace-connectors) and [Microsoft 365 connector](https://claude.com/docs/connectors/microsoft/365.md).
- Edison Mail (2026). [Privacy policy](https://www.edisonmail.com/privacy).
- Federal Trade Commission (2019). [Complaint and proposed settlement with Unrollme Inc.](https://www.ftc.gov/news-events/news/press-releases/2019/08/operator-email-management-service-settles-ftc-allegations-it-deceived-consumers-about-how-it) and [final order](https://www.ftc.gov/news-events/news/press-releases/2019/12/ftc-finalizes-settlement-company-misled-consumers-about-how-it-accesses-uses-their-email).
- National Cyber Security Centre (2025). [Prompt injection is not SQL injection (it may be worse)](https://www.ncsc.gov.uk/blog-post/prompt-injection-is-not-sql-injection).
- Reddy, P. and Gujral, A. S. (2025). [EchoLeak: The First Real-World Zero-Click Prompt Injection Exploit in a Production LLM System](https://arxiv.org/html/2509.10540v1).
