/**
 * Registries for the deterministic phishing pre-checks
 * (summarization/phishing-red-flags.ts). The LLM still judges every email these
 * checks do not settle; these lists only have to be precise, not complete.
 */

/** Values an `Authentication-Results` header reports for SPF, DKIM and DMARC. */
export const AUTH_RESULT_VALUES = {
  PASS: "pass",
  FAIL: "fail",
  SOFTFAIL: "softfail",
  NEUTRAL: "neutral",
  NONE: "none",
  TEMPERROR: "temperror",
  PERMERROR: "permerror",
} as const;

export type AuthResultValue =
  (typeof AUTH_RESULT_VALUES)[keyof typeof AUTH_RESULT_VALUES];

export const AUTH_METHODS = {
  SPF: "spf",
  DKIM: "dkim",
  DMARC: "dmarc",
} as const;

export type AuthMethod = (typeof AUTH_METHODS)[keyof typeof AUTH_METHODS];

/** Deterministic red flags. Values are shown to the model and in banner reasons. */
export const PHISHING_RED_FLAGS = {
  BRAND_IMPERSONATION: "brand impersonation",
  AUTH_FAILURE: "sender authentication failed",
  LINK_TEXT_MISMATCH: "link text shows a different domain than the link opens",
  OFF_BRAND_LINK:
    "links go to a domain unrelated to the brand the sender claims",
} as const;

export type PhishingRedFlag =
  (typeof PHISHING_RED_FLAGS)[keyof typeof PHISHING_RED_FLAGS];

/**
 * A brand that phishing commonly impersonates, and every domain its real mail
 * comes from. `names` are matched as whole words in the sender display name, so
 * they must not be common first names or words (no "Chase", "Square", "Meta").
 */
export interface ImpersonatedBrand {
  brand: string;
  names: readonly string[];
  domains: readonly string[];
}

export const IMPERSONATED_BRANDS: readonly ImpersonatedBrand[] = [
  {
    brand: "Twilio SendGrid",
    names: ["sendgrid", "twilio"],
    domains: [
      "sendgrid.com",
      "sendgrid.net",
      "twilio.com",
      "segment.com",
      "segment.io",
    ],
  },
  {
    brand: "Mailchimp",
    names: ["mailchimp"],
    domains: [
      "mailchimp.com",
      "mcsv.net",
      "mcdlv.net",
      "intuit.com",
      "mandrillapp.com",
    ],
  },
  {
    brand: "Mailgun",
    names: ["mailgun"],
    domains: ["mailgun.com", "mailgun.net", "mailgun.org", "sinch.com"],
  },
  {
    brand: "Postmark",
    names: ["postmark", "postmarkapp"],
    domains: ["postmarkapp.com", "wildbit.com", "activecampaign.com"],
  },
  {
    brand: "Brevo",
    names: ["brevo", "sendinblue"],
    domains: ["brevo.com", "sendinblue.com", "brevosend.com"],
  },
  {
    brand: "SparkPost",
    names: ["sparkpost"],
    domains: [
      "sparkpost.com",
      "sparkpostmail.com",
      "messagebird.com",
      "bird.com",
    ],
  },
  {
    brand: "Mailjet",
    names: ["mailjet"],
    domains: ["mailjet.com"],
  },
  {
    brand: "Klaviyo",
    names: ["klaviyo"],
    domains: ["klaviyo.com", "klaviyomail.com"],
  },
  {
    brand: "Constant Contact",
    names: ["constant contact"],
    domains: ["constantcontact.com"],
  },
  {
    brand: "PayPal",
    names: ["paypal"],
    domains: [
      "paypal.com",
      "paypal.com.au",
      "paypal.co.uk",
      "paypal.de",
      "paypal.ca",
      "paypal.fr",
      "paypal.es",
      "paypal.it",
      "paypal.nl",
    ],
  },
  {
    brand: "Microsoft",
    names: [
      "microsoft",
      "office 365",
      "microsoft 365",
      "onedrive",
      "sharepoint",
    ],
    domains: [
      "microsoft.com",
      "office.com",
      "office365.com",
      "outlook.com",
      "sharepoint.com",
      "onmicrosoft.com",
      "microsoftonline.com",
      "live.com",
      "hotmail.com",
      "azure.com",
      // SharePoint and OneDrive sharing notifications
      "sharepointonline.com",
      // Microsoft's own gTLD, e.g. teams.mail.microsoft
      "microsoft",
    ],
  },
  {
    brand: "Google",
    names: ["google", "gmail"],
    domains: [
      "google.com",
      "gmail.com",
      "youtube.com",
      "googlemail.com",
      "googlegroups.com",
      "google",
    ],
  },
  {
    brand: "Apple",
    names: ["apple", "icloud", "itunes"],
    domains: ["apple.com", "icloud.com", "me.com"],
  },
  {
    brand: "Amazon",
    names: ["amazon", "aws"],
    domains: [
      "amazon.com",
      "amazon.com.au",
      "amazon.co.uk",
      "amazon.ca",
      "amazon.de",
      "amazonaws.com",
      "aws.com",
      "amazonses.com",
      "awsevents.com",
      "amazon",
    ],
  },
  {
    brand: "Stripe",
    names: ["stripe"],
    domains: ["stripe.com"],
  },
  {
    brand: "DocuSign",
    names: ["docusign"],
    domains: ["docusign.com", "docusign.net"],
  },
  {
    brand: "Dropbox",
    names: ["dropbox"],
    domains: ["dropbox.com", "dropboxmail.com"],
  },
  {
    brand: "LinkedIn",
    names: ["linkedin"],
    domains: ["linkedin.com"],
  },
  {
    brand: "Netflix",
    names: ["netflix"],
    domains: ["netflix.com"],
  },
  {
    brand: "Coinbase",
    names: ["coinbase"],
    domains: ["coinbase.com"],
  },
  {
    brand: "Adobe",
    names: ["adobe"],
    // Adobe Acrobat Sign (formerly EchoSign) sends signature requests from its own domains
    domains: ["adobe.com", "adobesign.com", "echosign.com"],
  },
  {
    brand: "Xero",
    names: ["xero"],
    domains: ["xero.com"],
  },
  {
    brand: "GitHub",
    names: ["github"],
    domains: ["github.com"],
  },
  {
    brand: "Slack",
    names: ["slack"],
    domains: ["slack.com", "slackhq.com"],
  },
  {
    brand: "Zoom",
    names: ["zoom"],
    domains: ["zoom.us", "zoom.com", "zoomgov.com"],
  },
  {
    brand: "ANZ",
    names: ["anz"],
    domains: ["anz.com", "anz.com.au"],
  },
  {
    brand: "Westpac",
    names: ["westpac"],
    domains: ["westpac.com.au", "westpac.co.nz"],
  },
  {
    brand: "HSBC",
    names: ["hsbc"],
    domains: ["hsbc.com", "hsbc.com.au", "hsbc.co.uk"],
  },
  {
    brand: "Bank of America",
    names: ["bank of america"],
    domains: ["bankofamerica.com", "bofa.com"],
  },
  {
    brand: "Commonwealth Bank",
    names: ["commonwealth bank", "commbank"],
    domains: ["commbank.com.au", "cba.com.au"],
  },
];

/**
 * Link-rewriting services (ESP click tracking, mail-security proxies). Their
 * links never show the destination domain, so a visible-text/href mismatch
 * through one of them is normal and not a red flag. Wrappers that carry their
 * destination (LINK_WRAPPERS) are unwrapped first; this list covers the rest.
 */
export const LINK_REWRITE_DOMAINS: ReadonlySet<string> = new Set([
  "sendgrid.net",
  "list-manage.com",
  "mailchimp.com",
  "mandrillapp.com",
  "mailgun.org",
  "sparkpostmail.com",
  "hubspotlinks.com",
  "hs-sites.com",
  "awstrack.me",
  "createsend1.com",
  "cmail19.com",
  "cmail20.com",
  "customeriomail.com",
  "mlsend.com",
  "klclick.com",
  // Mailtrack / Mailsuite: per-sender open and click tracking for Gmail users
  // (`l.gotourl.es/l/<token>`), so one person's reply carries it too.
  "gotourl.es",
  "mailtrack.io",
  "outlook.com",
  "urldefense.com",
  "mimecast.com",
  "google.com",
]);

/** How a link wrapper carries the destination it redirects to. */
export const LINK_WRAPPER_ENCODINGS = {
  /** A query parameter holds the percent-encoded destination */
  QUERY_PARAM: "queryParam",
  /** The path after an opaque token is the percent-encoded destination */
  PATH_AFTER_TOKEN: "pathAfterToken",
  /** Proofpoint v2: `u=` with "-" for "%" and "_" for "/" */
  PROOFPOINT_V2: "proofpointV2",
  /** Proofpoint v3: the destination sits between "/v3/__" and "__;" */
  PROOFPOINT_V3: "proofpointV3",
} as const;

export type LinkWrapperEncoding =
  (typeof LINK_WRAPPER_ENCODINGS)[keyof typeof LINK_WRAPPER_ENCODINGS];

/**
 * A mail-security gateway or redirector that rewrites every link in an email
 * to pass through itself. Organisations apply these to all mail, in both
 * directions, so a wrapped link says nothing about the sender's intent; the
 * destination inside it is what the phishing checks compare.
 */
export interface LinkWrapper {
  service: string;
  /** Matches this host and its subdomains */
  host: string;
  pathPrefix?: string;
  encoding: LinkWrapperEncoding;
  /** Query parameters that may carry the destination, in order of preference */
  params?: readonly string[];
}

export const LINK_WRAPPERS: readonly LinkWrapper[] = [
  {
    service: "Microsoft Safe Links",
    host: "safelinks.protection.outlook.com",
    encoding: LINK_WRAPPER_ENCODINGS.QUERY_PARAM,
    params: ["url"],
  },
  {
    service: "Microsoft Safe Links",
    host: "safelinks.protection.office365.us",
    encoding: LINK_WRAPPER_ENCODINGS.QUERY_PARAM,
    params: ["url"],
  },
  {
    service: "Cisco Secure Email",
    host: "secure-web.cisco.com",
    encoding: LINK_WRAPPER_ENCODINGS.PATH_AFTER_TOKEN,
  },
  {
    service: "Proofpoint URL Defense",
    host: "urldefense.proofpoint.com",
    pathPrefix: "/v2/url",
    encoding: LINK_WRAPPER_ENCODINGS.PROOFPOINT_V2,
    params: ["u"],
  },
  {
    service: "Proofpoint URL Defense",
    host: "urldefense.com",
    pathPrefix: "/v3/__",
    encoding: LINK_WRAPPER_ENCODINGS.PROOFPOINT_V3,
  },
  {
    service: "Barracuda Link Protection",
    host: "linkprotect.cudasvc.com",
    pathPrefix: "/url",
    encoding: LINK_WRAPPER_ENCODINGS.QUERY_PARAM,
    params: ["a"],
  },
  {
    service: "Trend Micro Click-Time Protection",
    host: "trendmicro.com",
    pathPrefix: "/wis/clicktime/v1/query",
    encoding: LINK_WRAPPER_ENCODINGS.QUERY_PARAM,
    params: ["url"],
  },
  {
    // Google Calendar invites route every external link through it
    service: "Google redirect",
    host: "google.com",
    pathPrefix: "/url",
    encoding: LINK_WRAPPER_ENCODINGS.QUERY_PARAM,
    params: ["q", "url"],
  },
];

/** Cisco wrapping Google's redirect wrapping the destination is three deep. */
export const MAX_LINK_UNWRAP_DEPTH = 5;

/**
 * Second-level labels of multi-part public suffixes (".co.uk", ".com.au"). The
 * registered domain of "paypal.com.au" is all three labels, not "com.au".
 */
export const MULTI_PART_SUFFIX_LABELS: ReadonlySet<string> = new Set([
  "co",
  "com",
  "org",
  "net",
  "gov",
  "edu",
  "ac",
]);

/**
 * Top-level domains a bare anchor text like "paypal.com" must end in to count
 * as a visible domain. Without a scheme or "www." prefix, text such as
 * "report.pdf" would otherwise read as a hostname.
 */
export const LINK_TEXT_TLDS: ReadonlySet<string> = new Set([
  "com",
  "net",
  "org",
  "io",
  "co",
  "au",
  "uk",
  "nz",
  "ca",
  "us",
  "de",
  "gov",
  "edu",
  "info",
  "biz",
  "app",
  "dev",
  "ai",
  "me",
]);

/**
 * Opens each message's header in the thread text the phishing check judges
 * (see phishing-thread-input.ts); a body starting with it is a prepared thread.
 */
export const PHISHING_THREAD_MESSAGE_PREFIX = "[Message from ";
