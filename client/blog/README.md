# BearlyMail blog

Static, search-engine-readable articles served at `/blog/`. Posts are markdown files in
`blog/posts/`; `npm run build` turns them into plain HTML under `build/blog/` (after the
Vite build) together with `build/sitemap.xml` and `build/blog/rss.xml`.

The blog is deliberately not part of the React app: crawlers get complete HTML, the pages
ship no JavaScript, and they pass the site's `script-src 'self'` Content Security Policy.

## Add a post

1. Create `blog/posts/<slug>.md`. The file name is the URL: `/blog/<slug>/`.
2. Pick a hero image (see below).
3. Run `npm run build` and open `build/blog/<slug>/index.html`, or serve `build/` with any
   static server. The build fails with a list of problems if a post is invalid.

### Frontmatter

```yaml
---
title: "Email Triage: How to Sort Your Inbox in Minutes" # max 70 characters
description: "One or two sentences for search results." # max 160 characters
date: 2026-12-25
updated: 2027-01-10 # optional
category: inbox-systems # a slug from CATEGORIES in scripts/blog/config.mjs
keyword: email triage # the main search term the post targets
keywords: [email triage system, how to triage email] # optional secondary terms
imageAlt: "What the hero image shows, for screen readers"
featured: true # optional: lists the post under "Start here" on the blog home page
takeaways: # optional: 3-5 bullets shown in a box above the article
  - "Triage is sorting, not answering."
faq: # optional: rendered as a section and as FAQPage structured data
  - q: "What is email triage?"
    a: "A quick first pass that sorts messages by what they need."
quote: "A founder quote for this topic, without quotation marks." # max 420 characters
cta: # plain text; the trial link is added automatically
  heading: "Stop triaging by hand" # max 60 characters, end-of-article box
  text: "What BearlyMail does about this article's problem." # max 260 characters
  inline: "A one or two sentence version shown mid-article." # max 260 characters
related: [inbox-zero, email-batching] # optional: slugs to show first under "Keep reading"
---
```

### Body

- Start with a short introduction, then use `##` for sections and `###` inside them. Do not
  use `#`: the title is the page's H1.
- Link to other posts as `/blog/<slug>/` and to categories as `/blog/category/<slug>/`. The
  build fails on links to posts that do not exist.
- Put `<!-- quote -->` and `<!-- cta -->` once each on a line of their own, where the founder quote
  and the mid-article call to action should appear. Quotes are attributed to a real person, who
  has to approve new ones before they are published.
- New readers can sign up only with a Google, Microsoft or Zoho account. The line under the button at
  the end says so (`SIGNUP_NOTE` in `scripts/blog/templates.mjs`), but the mid-article box has no such
  line, so do not aim it at people who only have an iCloud, Yahoo or other IMAP address.
- End with a `## Sources` list. Link every study or statistic to its original source.
- Tables, lists, blockquotes and inline code are styled. Raw HTML is passed through.
- Keep each paragraph on one line. A line break in the markdown is a line break on the page, so
  that a sign-off in an email template stays on its own line.
- Write in American English, including dates ("December 25, 2026").

## Hero images

Every post needs `public/blog/images/<slug>.webp` and a credit file
`blog/credits/<slug>.json`. The credit is printed under the image, which is what the
Creative Commons licences require.

```bash
npm run blog:image -- search "laptop coffee desk"
npm run blog:image -- pick <slug> "File:Exact title from the search results.jpg"
```

The tool searches Wikimedia Commons and only offers landscape images under CC0, public
domain, CC BY or CC BY-SA (no non-commercial or no-derivatives licences). `pick` downloads
a 1280px version, converts it to WebP (needs `cwebp`: `brew install webp`) and writes the
credit file. Each image can be the hero of one post only. Look at the image before
committing it.

## Layout

| Path | Purpose |
| --- | --- |
| `blog/posts/*.md` | Articles |
| `blog/credits/*.json` | Image attribution, one per post |
| `public/blog/images/*.webp` | Hero images |
| `scripts/blog/config.mjs` | Site URL, categories, limits |
| `scripts/blog/build-blog.mjs` | Generator entry point |
| `scripts/blog/templates.mjs` | Page HTML and structured data |
| `scripts/blog/blog.css` | Stylesheet (fonts are copied from `@fontsource`) |

## Hosting

The pages are written as `blog/<slug>/index.html`. The production CloudFront distribution
needs the `blog*` behaviour from the infrastructure repo, which maps `/blog/<slug>/` to that
file; without it CloudFront serves the React app for those URLs. nginx (self-hosting) needs
nothing extra: `try_files $uri $uri/` already resolves directory indexes.
