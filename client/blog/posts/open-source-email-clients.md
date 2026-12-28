---
title: "Open-Source Email Clients and Self-Hosted AI Inboxes"
description: "Find the right open source email client for work: which ones are free for business use, which handle Microsoft 365, and what self-hosting takes."
date: 2026-12-25
category: email-tools
keyword: open source email client
keywords: [email management software open source, self hosted ai email, self hosted webmail, free open source email app]
imageAlt: "Network cables in rainbow colors plugged into a blue network switch"
takeaways:
  - "Thunderbird is the open source email client to try first: free for business use too, with apps for Windows, macOS, Linux and Android."
  - "On Microsoft 365, Thunderbird covered email but not calendars in September 2026. Mailspring 2 lists both, if your company allows IMAP."
  - "Self-hosted webmail such as Roundcube or Nextcloud Mail puts your inbox in a browser and makes updates and backups your job."
  - "A self-hosted AI inbox still sends email text to the AI provider you connect, unless you run a local model."
  - "Read the license, then find out who works on the project and who pays them. Inbox Zero limits business use, and our own BearlyMail is free to self-host for noncommercial use only."
faq:
  - q: "What is the best open source email client?"
    a: "Thunderbird, for most people. It is free for business use too, covers Windows, macOS, Linux and Android, and has employees who maintain it. Pick Mailspring for a more modern look or a Microsoft 365 calendar beside your mail, and FairEmail for detailed privacy settings on Android. On Linux, Evolution, KMail and Geary each fit their own desktop."
  - q: "Is there an open source alternative to Outlook?"
    a: "Mailspring comes closest if your company uses Microsoft 365. Version 2 shows an Office 365 calendar beside your mail, provided IMAP is allowed on your account. Thunderbird also combines email, calendar and contacts, but in September 2026 its new Microsoft link covered email only. Evolution connects to Exchange through an extension and runs on Linux desktops."
  - q: "Can I run an AI email assistant on my own server?"
    a: "Yes. Inbox Zero publishes Docker-based setup instructions and works with Gmail and Outlook. You supply your own Google or Microsoft app credentials and an AI provider. Its documentation also lists Ollama, which runs models on your own hardware, so message content does not have to go to a hosted AI company. Check the license first if it is for work."
  - q: "Does open source mean more private?"
    a: "It means the code can be inspected, which is useful but different. Privacy still depends on where your mail is stored, which outside services the app calls, and how well the server is maintained. A neglected self-hosted server can be riskier than a well-run commercial service. Look at the data flow as well as the license."
---

The best open source email client for most people is Thunderbird. It is free, for business use too, and runs on Windows, macOS, Linux and Android. If your company uses Microsoft 365 and you want its calendar beside your mail, look at Mailspring. For an inbox on your own server, look at Roundcube or Nextcloud Mail, and for AI sorting that you host yourself, Inbox Zero.

If you do not already run a server, stop at Thunderbird or Mailspring. The self-hosted options need updates and backups for as long as you use them.

## Thunderbird was supposed to be finished in 2012

On July 6, 2012, a [TechCrunch headline](https://techcrunch.com/2012/07/06/so-thats-it-for-thunderbird/) announced that this was it for Thunderbird. The same day, Mitchell Baker of Mozilla [had written](https://mitchellbaker.net/2012/07/thunderbird-stability-and-community-innovation/) that continued innovation in the program was not a priority for Mozilla. Security updates would carry on, and new features were up to the community. TechCrunch doubted that the community would step in. According to a leaked letter, more than 20 million people were using it.

The team has since described the time that followed: "Thunderbird was in survival mode." A core team, users and donors kept it alive. Then came 2022. Donations reached $6,442,704, from a donor base of about 300,000 daily users, and made up more than 99.9% of the year's revenue. The staff grew from 15 to 24 ([financial report](https://blog.thunderbird.net/2023/05/thunderbird-is-thriving-our-2022-financial-report/)).

The license allowed other people to carry on. Somebody still had to do the work, and somebody had to pay. So when you compare the projects below, read the license first, because it says what you may do. Then ask who works on the project and where their money comes from. That tells you whether anyone is likely to be fixing it five years from now.

Those donations come to about $21 for each person in the donor base. If ten of you use Thunderbird at work, $210 a year is a sensible line in the software budget.

## Which open source email client should you choose?

BearlyMail, which publishes this blog, appears below too. You can read our code and host it yourself, but only for noncommercial use, so it is source-available and not open source. Licenses and versions come from each project's own site or repository, checked on December 25, 2026. This is a comparison on paper, with no hands-on testing.

| Your situation | Choose | Why |
| --- | --- | --- |
| You want a free app and no server | Thunderbird | Mail, calendar and contacts in one app, with paid developers behind it |
| Your company uses Microsoft 365 | Thunderbird for mail, Mailspring for mail and calendar | Both depend on what your administrator allows |
| You want a more modern-looking desktop app | Mailspring | Free core app with themes and a calendar |
| You use an Android phone | Thunderbird for Android, or FairEmail | FairEmail has more privacy settings |
| You use an iPhone | None yet | Thunderbird's iPhone app is still a test build |
| Your computer runs Linux | Evolution, KMail or Geary | Each is made for a Linux desktop |
| You already run a mail server | Roundcube | Opens an IMAP mailbox in any browser |
| You already run Nextcloud | Nextcloud Mail | Sits beside your files and calendar |
| You want AI sorting and enjoy running servers | Inbox Zero | Works with Gmail and Outlook, and can use a local AI model |
| You want AI sorting without a server | A hosted service | See [the best AI email assistants](/blog/best-ai-email-assistants/) |

All of these work with an email account you already have, so your address stays the same.

## Licenses, platforms and latest releases

| Project | Runs on | License | Free for business use? | Latest release |
| --- | --- | --- | --- | --- |
| Thunderbird | Windows, macOS, Linux | MPL 2.0 | Yes | [Version 162](https://www.thunderbird.net/) |
| Thunderbird for Android | Android | Apache 2.0 | Yes | [December 2026](https://github.com/thunderbird/thunderbird-android/releases) |
| Mailspring | Windows, macOS, Linux | GPL-3.0 | Yes | [2.0.3, December 2026](https://github.com/Foundry376/Mailspring/releases) |
| FairEmail | Android | GPL-3.0 | Yes | [December 2026](https://github.com/M66B/FairEmail/releases) |
| KMail | Linux | GPL-2.0 or later | Yes | 6.9.0, December 2026 |
| Evolution | Linux | [LGPL and GPL, by file](https://github.com/GNOME/evolution/blob/master/COPYING) | Yes | 3.62.2, November 2026 |
| Geary | Linux | LGPL-2.1 or later | Yes | 51.0, December 2026 |
| Roundcube | Your web server | GPL-3.0 or later, with exceptions for skins and plugins | Yes | [1.7.7, November 2026](https://github.com/roundcube/roundcubemail/releases/tag/1.7.7) |
| Nextcloud Mail | Your Nextcloud server | AGPL-3.0 | Yes | Code updated December 2026 |
| Inbox Zero | Your server, with Docker | AGPL-3.0 plus extra terms | With fewer than five business users | Code updated December 2026 |
| BearlyMail (our product) | Your server, with Docker | PolyForm Noncommercial | No, you need a paid license | Maintained by us |

## The best open-source desktop and mobile clients

### Thunderbird

[Thunderbird](https://www.thunderbird.net/) combines mail, calendar and contacts, with a unified inbox, filters, tags and add-ons. It is part of the Mozilla family, runs on contributions and [has employees](https://www.thunderbird.net/en-US/about/) who develop and maintain it. The [Android app](https://github.com/thunderbird/thunderbird-android) is based on K-9 Mail, and the iPhone version is [still being tested](https://roadmaps.thunderbird.net/en-US/ios/).

On Microsoft 365, mail that already works over IMAP needs no change. Otherwise get version 154 or later. Microsoft is closing an older link, Exchange Web Services (EWS), in stages from October 2026, and the long-term version (153) [lacks the replacement](https://blog.thunderbird.net/2026/09/thunderbird-desktop-new-protocol-support-microsoft-graph-api/), Microsoft Graph. In September 2026 Graph covered email only. In a new Microsoft 365 organization, Thunderbird is one of the few mail apps you can [connect without an administrator](/blog/best-email-client-for-mac/#can-you-connect-it-without-asking-it).

**Good for:** almost anyone who wants a full client at no cost. **Less good for:** iPhone users, and people who need a Microsoft 365 calendar beside their mail.

Even where you can connect it yourself, tell IT first. For a Microsoft 365 account:

> Hi [name],
>
> I'd like to read my work email in Thunderbird, version 154 or later. It's free for business use and connects through Microsoft Graph. For now that covers email only, so I'd keep Outlook for my calendar.
>
> Is there any reason not to? If there is, which mail apps do we support?

If the worry is that there is nobody to call when it breaks, agree. Then point out that your mail stays with Microsoft, so on a bad day you can open it in a browser while somebody fixes the program.

### Mailspring

[Mailspring](https://www.getmailspring.com/) works with Gmail, Office 365 and other accounts over IMAP. Version 2 arrived in December 2026 and added contacts and a full calendar, which connects to Google and Office 365 and lets you answer meeting invitations. Mail syncs directly between your computer and your provider, and you can read, send and organize it without a Mailspring ID.

AI is off until you turn it on. Add-ons called Views then [read your mail with a model on your own computer](https://github.com/Foundry376/Mailspring), although the example emails you pick while building one go to an AI service in the cloud.

The core app is free. Pro costs $8 a month (December 2026) and adds read receipts, link tracking and contact profiles. A small independent team maintains it, and says active development resumed in 2025.

**Good for:** people on Microsoft 365 who want mail and calendar in one app. **Less good for:** companies that block IMAP, and anyone who wants the same app on a phone, because it is desktop only.

### FairEmail

[FairEmail](https://email.faircode.eu/) is an Android app focused on privacy. Its [project page](https://github.com/M66B/FairEmail) lists unlimited accounts, a unified inbox, OpenPGP encryption, no ads and no tracking. Snooze, reply templates, filter rules and S/MIME encryption are paid extras. It does not support Microsoft's own Exchange protocols, so a work account has to allow IMAP.

**Good for:** Android users who like plain design and detailed settings.

### KMail, Evolution and Geary

These are Linux desktop apps. [KMail](https://apps.kde.org/kmail2/) belongs to KDE and supports IMAP, POP3 and Exchange, with strong encryption options. [Evolution](https://flathub.org/apps/org.gnome.Evolution) combines mail, calendar and address book for GNOME, with an extension for Exchange. [Geary](https://flathub.org/apps/org.gnome.Geary) is the simplest of the three, built around conversations, for Gmail and other IMAP accounts.

KMail and Evolution both describe their Exchange support as EWS, the link Microsoft is closing, so do not connect a Microsoft 365 account that way.

**Good for:** Linux users who want an app that matches their desktop. On other systems, see [the best clients for Windows](/blog/best-email-client-for-windows/) or [for Mac](/blog/best-email-client-for-mac/).

## Self-hosted webmail

[Roundcube](https://github.com/roundcube/roundcubemail) is a browser-based IMAP client with an address book, folder management, search and a plugin system. It needs a web server with PHP and a database. Its latest version, from November 23, 2026, was a security update, so be ready to install new ones quickly.

[Nextcloud Mail](https://github.com/nextcloud/mail) makes sense if you already use Nextcloud for files and calendars. It connects any IMAP account, shows several accounts in a unified inbox, and includes a Priority Inbox. The project says that model is trained on your own server using your own data, so the sorting does not depend on an outside AI company. Thread summaries are optional, and where that text goes depends on the AI backend you install.

## Self-hosted AI email

### Inbox Zero

[Inbox Zero](https://github.com/elie222/inbox-zero) (the product, named after the method) connects to Gmail or Outlook. It labels mail using rules you write in plain English, drafts replies, blocks cold email, and offers bulk unsubscribe and archive tools.

The [quick start](https://docs.getinboxzero.com/hosting/quick-start) needs Docker and Node.js, then two commands. A setup wizard asks for Google or Microsoft app credentials and an AI provider. For a public server, the [self-hosting guide](https://docs.getinboxzero.com/hosting/self-hosting) asks for at least 2 GB of memory, two CPU cores, 20 GB of storage and a domain name.

Read the [license](https://github.com/elie222/inbox-zero/blob/main/LICENSE) before using it at work. An organization with five or more people using it for business needs an enterprise license, and selling the software needs written permission. There is also a [paid hosted version](https://www.getinboxzero.com/pricing), from $20 a month billed annually.

### BearlyMail (our product)

The [code is public](https://github.com/Focus-Bear/bearlymail), and you can host it yourself with Docker by following the [setup guide](https://github.com/Focus-Bear/bearlymail/blob/main/SELF-HOSTING.md). The license is [PolyForm Noncommercial](https://polyformproject.org/licenses/noncommercial/1.0.0). Personal use is free, as is use by charities, schools and government bodies. Commercial use needs a paid license, so our terms are stricter than Inbox Zero's for a small business.

The guide asks for an API key from OpenAI, Google Gemini or AWS Bedrock, so email text goes to that company. What the program does with your mail is [described at the end](#how-bearlymail-sorts-your-mail-on-our-server-or-on-yours).

## Why self-host your email tools?

Good reasons:

- **Control over data.** Message data that the tool stores sits on a server you chose.
- **Inspection.** You, or someone you trust, can read the code and see what it does.
- **Continuity.** If the company behind a tool closes or moves on, you can keep running your copy. Thunderbird's users went further and paid for a team.

Weaker reasons:

- **Saving money.** You swap a subscription for a server bill, AI usage fees and your own time.
- **Automatic privacy.** Self-hosting an AI inbox with a hosted AI provider still sends email text to that provider. To avoid that, you need a local model. Inbox Zero's [AI setup docs](https://docs.getinboxzero.com/hosting/llm-setup) list Ollama for this, and you will need hardware that can run it.

Then there is the work. Jeremy Nagel, who founded BearlyMail, once published some code for free and found out who installs free code:

> "The first popular feature was a round robin lead distribution system for sales teams that wanted to make sure prospective customers were fanned out to sales reps in an even manner. I wrote a blog post with some sample code and it became the most popular post on my blog. Most Zoho clients aren't technical and would still ask me to implement it for them even though I'd made the code available for free. To avoid having to duplicate the work, I built a plugin on Zoho Marketplace that people could install without needing me to help."
>
> Jeremy Nagel, Founder of BearlyMail

His clients needed a person, and so will your colleagues. Before you pick a self-hosted tool, write down who installs it, and who looks after it when that person is on vacation. If both answers are you, choose a desktop client.

Updates, backups, access control and expired certificates also become your job. If you would not notice for a week that a server of yours had stopped updating, do not put your email on it. Before you add AI, go through [ten questions about AI and work email](/blog/ai-email-privacy/).

If you host for colleagues, copy this table into your wiki and fill it in before the first mailbox is connected:

| Write down | Example |
| --- | --- |
| Who installs updates, and who covers | Dana every Monday, Sam when she is away |
| Where the backup is, and when you last restored it | Second server, restored December 2 |
| How it reads mail, and who approved that | Google app credentials, approved by IT |
| Which license, and whether it fits | AGPL-3.0 plus extra terms, we are four people |
| How to remove it | Revoke the credentials, mail stays in Gmail |

> If you have enough servers to look after, leave this one to us. BearlyMail sorts your work email by priority in the browser, and you can read its code before you connect anything. [Try BearlyMail free](/login)

## Check a project before you commit

Spend five minutes on any open-source email project with these five checks:

1. **Latest release.** Something within the past few months is a good sign. [Zero](https://github.com/Mail-0/Zero), an AI email app you can host yourself, had code changes in November 2026, but its only tagged release is version 0.1, from July 2025.
2. **License file.** Open the actual file and scroll past the first screen. Extra terms can sit above or below the standard text, and the word "noncommercial" rules out use in a business.
3. **People and money.** Thunderbird has staff and donors. Mailspring has a small team and a Pro version to sell. If you find one maintainer and no income, the program may still be excellent, but decide now what you would do if that person got a new job.
4. **Account support.** Confirm your provider is named. For Microsoft 365, look for IMAP or Microsoft Graph.
5. **Exit route.** Make sure mail stays with your provider, so you can remove the tool without losing anything.

If you are starting today, install Thunderbird, connect one account, and use it for a week. On Friday, finish this sentence: "I would use it for good if it only had..."

- **My Microsoft 365 calendar:** try Mailspring next.
- **A way to open it on any computer:** look at Roundcube, or at Nextcloud Mail if you have Nextcloud.
- **Something that sorts the mail for me:** that is an AI inbox, and you have to decide whether you run it or somebody else does.
- **Nothing:** stay, and put the $21 in the budget.

## How BearlyMail sorts your mail, on our server or on yours

If your Friday sentence ended with sorting, that is what BearlyMail, our own product, does. It runs in the browser on top of your Gmail, Google Workspace or Microsoft 365 account. Picture a Tuesday for Dana, who installs the updates in the wiki table above.

She opens her browser at 9:00. Overnight, 64 emails have arrived, most of them written by machines. Triage starts with the ones that score highest, "3 of 64": a certificate that expires tonight, a colleague who can't open the shared files, and a question on a pull request. She has connected GitHub, so the pull request's current status is shown with the email. The other 61 stay out of sight until she asks for them.

She stars the certificate and the locked-out colleague. Both move to Action, each with a summary. When she presses Reply, there is a suggested answer to edit. The monitoring notices have a category to themselves, and she clears it with Archive All. When she has done that often enough without opening any, BearlyMail offers to archive them for her from then on. Nothing is archived automatically until she says yes.

Letting the colleague back into the files needs Sam's approval. Dana asks for it in a reply to his last email and sets "Expect a reply within" to 48 hours. If he hasn't answered by Thursday morning, the thread is in Follow Up. She opens it and presses Reply, and BearlyMail drafts a polite nudge.

Mail that can wait reaches her at 9:00, 12:00 and 3:30, and time-critical mail comes in between, within minutes. No sound or pop-up goes with it, so a server that falls over at 3 a.m. still needs something that rings.

Where all this runs is up to you:

- **On our server.** We do the updating. Your stored mail is encrypted and sits on AWS in Sydney. Google, OpenAI, Amazon and TypeSafe AI process it for us, and [our privacy page](/privacy) lists what each of them receives.
- **On yours.** You run it with Docker Compose and bring your own app credentials from Google, Microsoft or Zoho. The license and the AI key work as [described above](#bearlymail-our-product).

If you want an installed program, or one that is free at work, Thunderbird is the better choice. BearlyMail has no desktop or phone app. On our server it costs $5 a month after 7 free days, and you don't need a card to start. If you decide not to pay, it keeps going, with AI on 100 emails a month.

[Try BearlyMail free](/login)

## Sources

- Baker, M. (2012). [Thunderbird: Stability and Community Innovation](https://mitchellbaker.net/2012/07/thunderbird-stability-and-community-innovation/).
- TechCrunch (2012). [So, That's It For Thunderbird](https://techcrunch.com/2012/07/06/so-thats-it-for-thunderbird/).
- Thunderbird (2023). [Thunderbird Is Thriving: Our 2022 Financial Report](https://blog.thunderbird.net/2023/05/thunderbird-is-thriving-our-2022-financial-report/).
- Thunderbird (2026). [Thunderbird](https://www.thunderbird.net/), [About](https://www.thunderbird.net/en-US/about/), [iOS roadmap](https://roadmaps.thunderbird.net/en-US/ios/), [Microsoft Graph API support](https://blog.thunderbird.net/2026/09/thunderbird-desktop-new-protocol-support-microsoft-graph-api/), [Thunderbird for Android repository](https://github.com/thunderbird/thunderbird-android) and [its releases](https://github.com/thunderbird/thunderbird-android/releases).
- Foundry376 (2026). [Mailspring](https://www.getmailspring.com/), [repository](https://github.com/Foundry376/Mailspring) and [releases](https://github.com/Foundry376/Mailspring/releases).
- FairCode (2026). [FairEmail](https://email.faircode.eu/), [repository](https://github.com/M66B/FairEmail) and [releases](https://github.com/M66B/FairEmail/releases).
- KDE (2026). [KMail](https://apps.kde.org/kmail2/).
- GNOME (2026). [Evolution on Flathub](https://flathub.org/apps/org.gnome.Evolution), [Evolution license file](https://github.com/GNOME/evolution/blob/master/COPYING) and [Geary on Flathub](https://flathub.org/apps/org.gnome.Geary).
- Roundcube (2026). [Roundcube Webmail repository](https://github.com/roundcube/roundcubemail) and [version 1.7.7](https://github.com/roundcube/roundcubemail/releases/tag/1.7.7).
- Nextcloud (2026). [Nextcloud Mail repository](https://github.com/nextcloud/mail).
- Inbox Zero (2026). [Repository](https://github.com/elie222/inbox-zero), [license](https://github.com/elie222/inbox-zero/blob/main/LICENSE), [quick start](https://docs.getinboxzero.com/hosting/quick-start), [self-hosting guide](https://docs.getinboxzero.com/hosting/self-hosting), [AI setup](https://docs.getinboxzero.com/hosting/llm-setup) and [pricing](https://www.getinboxzero.com/pricing).
- Focus Bear (2026). [BearlyMail repository](https://github.com/Focus-Bear/bearlymail) and [self-hosting guide](https://github.com/Focus-Bear/bearlymail/blob/main/SELF-HOSTING.md).
- PolyForm Project. [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0).
- Zero (2026). [Repository](https://github.com/Mail-0/Zero).
