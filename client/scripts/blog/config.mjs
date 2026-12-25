import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CLIENT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** bearlymail.com 301s here, so this is the canonical origin for every blog URL. */
export const SITE_URL = 'https://app.bearlymail.com';
export const SITE_NAME = 'BearlyMail';
export const FOUNDER = { name: 'Jeremy Nagel', role: 'Founder of BearlyMail' };
export const BLOG_TITLE = 'The BearlyMail Blog';
export const BLOG_TAGLINE = 'Research-backed ways to spend less of your workday in your inbox.';
export const BLOG_DESCRIPTION =
  'Research-backed guides for people whose work arrives by email: overload, triage, batching, ADHD-friendly habits and AI tools. From the team behind BearlyMail.';
export const BLOG_BASE_PATH = '/blog';
export const SIGNUP_PATH = '/login';
export const PUBLISHER_LOGO_PATH = '/landing/bearlymail-logo.png';
export const BRAND_MARK_PATH = '/landing/bearlymail-mark.svg';

export const POSTS_DIR = path.join(CLIENT_ROOT, 'blog', 'posts');
export const CREDITS_DIR = path.join(CLIENT_ROOT, 'blog', 'credits');
export const IMAGES_DIR = path.join(CLIENT_ROOT, 'public', 'blog', 'images');
export const IMAGES_URL_PATH = `${BLOG_BASE_PATH}/images`;
export const BUILD_DIR = path.join(CLIENT_ROOT, 'build');
export const BLOG_OUT_DIR = path.join(BUILD_DIR, 'blog');
export const STYLESHEET_SOURCE = path.join(CLIENT_ROOT, 'scripts', 'blog', 'blog.css');
export const FONTSOURCE_DIR = path.join(CLIENT_ROOT, 'node_modules', '@fontsource');

export const IMAGE_EXTENSION = '.webp';
export const WORDS_PER_MINUTE = 230;
export const MAX_DESCRIPTION_LENGTH = 160;
export const MAX_TITLE_LENGTH = 70;
export const MAX_CTA_HEADING_LENGTH = 60;
export const MAX_CTA_TEXT_LENGTH = 260;
export const MAX_QUOTE_LENGTH = 420;
export const RELATED_POST_COUNT = 3;
export const RSS_ITEM_LIMIT = 50;

/** Self-hosted so the pages need no third-party font request. `weights` are the files copied. */
export const FONTS = [
  { family: 'Lexend', packageDir: 'lexend', filePrefix: 'lexend-latin', weights: [400, 500, 600, 700] },
  {
    family: 'JetBrains Mono',
    packageDir: 'jetbrains-mono',
    filePrefix: 'jetbrains-mono-latin',
    weights: [500, 700],
  },
];

/** Order here is the order of sections on the blog index. */
export const CATEGORIES = [
  {
    slug: 'email-overload',
    name: 'Email overload',
    description: 'Why work inboxes get out of hand, what that costs, and how to dig out.',
  },
  {
    slug: 'inbox-systems',
    name: 'Inbox systems',
    description: 'Inbox Zero, triage, the 4 Ds and other methods for processing email, checked against the research.',
  },
  {
    slug: 'adhd-email',
    name: 'ADHD and email',
    description: 'Ways to handle work email that suit an ADHD brain instead of fighting it.',
  },
  {
    slug: 'focus-and-batching',
    name: 'Focus and batching',
    description: 'Checking email less often, taming notifications and protecting deep work.',
  },
  {
    slug: 'email-psychology',
    name: 'Email psychology',
    description: 'The science of email stress, anxiety, avoidance and the urge to check, at work and after hours.',
  },
  {
    slug: 'gmail',
    name: 'Gmail',
    description: 'Filters, labels, search and settings that make Gmail easier to keep under control.',
  },
  {
    slug: 'outlook',
    name: 'Outlook',
    description: 'Rules, Focused Inbox, categories and clean-up tools for Outlook and Microsoft 365.',
  },
  {
    slug: 'ai-email',
    name: 'AI and email',
    description: 'What AI can and cannot do for your inbox: prioritization, triage, summaries and drafts.',
  },
  {
    slug: 'email-tools',
    name: 'Email tools',
    description: 'Comparisons of email clients and inbox tools, our own included, and how to choose one.',
  },
  {
    slug: 'email-at-work',
    name: 'Email at work',
    description: 'Email habits for managers, founders, teams and anyone whose job runs through an inbox.',
  },
  {
    slug: 'replies-and-follow-ups',
    name: 'Replies and follow-ups',
    description: 'Answering faster, following up without nagging and keeping track of what you are waiting on.',
  },
];

/** Each post places its founder quote and its mid-article call to action by putting these on a line of their own. */
export const BODY_MARKERS = { quote: '<!-- quote -->', cta: '<!-- cta -->' };

/** Licences that allow commercial use and modification (resizing / re-encoding). */
export const ALLOWED_IMAGE_LICENSES = [
  /^cc0/i,
  /^public domain/i,
  /^pd\b/i,
  /^cc by(-sa)? \d/i,
  /^cc-by(-sa)?-\d/i,
  /^no restrictions/i,
];

/** Client-rendered marketing pages listed in the sitemap next to the blog. */
export const MARKETING_SITEMAP_PATHS = ['/', '/for/engineering-managers', '/for/product-managers'];
