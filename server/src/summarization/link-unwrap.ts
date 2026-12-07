/**
 * Resolves links rewritten by mail-security gateways and redirectors (Cisco
 * Secure Email, Microsoft Safe Links, Proofpoint, Google's redirect…) to the
 * destination they carry.
 *
 * A university's gateway rewrites every link in every email it relays, so a
 * calendar reply whose text shows "meet.google.com" opens secure-web.cisco.com.
 * Comparing the text against the wrapper read that as a disguised link and the
 * email was flagged as phishing; the phishing checks compare the destination.
 */

import {
  LINK_WRAPPER_ENCODINGS,
  LINK_WRAPPERS,
  LinkWrapper,
  LinkWrapperEncoding,
  MAX_LINK_UNWRAP_DEPTH,
} from "../constants/phishing.constants";

export interface UnwrappedLink {
  /** The destination, or the innermost link that could not be unwrapped */
  url: string;
  /** Services peeled off, outermost first */
  wrappers: string[];
  /** A known wrapper whose destination is unreadable (an encrypted token) */
  isOpaque: boolean;
}

/** http(s) URLs in plain text or raw HTML. */
export const URL_IN_TEXT_PATTERN = /https?:\/\/[^\s"'<>)]+/gi;

const WEB_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:"]);
const ENCODED_AMPERSAND_PATTERN = /&amp;/gi;
const PROOFPOINT_V2_ESCAPES: ReadonlyArray<[RegExp, string]> = [
  [/-/g, "%"],
  [/_/g, "/"],
];
const PROOFPOINT_V3_START = "/v3/__";
const PROOFPOINT_V3_END = "__;";
/** "", the opaque token, then the encoded destination */
const PATH_SEGMENTS_BEFORE_DESTINATION = 2;

function parseWebUrl(value: string): URL | null {
  try {
    const url = new URL(value.trim());
    return WEB_PROTOCOLS.has(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

function decodeOrNull(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function findWrapper(url: URL): LinkWrapper | undefined {
  const host = url.hostname.toLowerCase();
  return LINK_WRAPPERS.find(
    (wrapper) =>
      (host === wrapper.host || host.endsWith(`.${wrapper.host}`)) &&
      (!wrapper.pathPrefix || url.pathname.startsWith(wrapper.pathPrefix)),
  );
}

function destinationInParams(url: URL, wrapper: LinkWrapper): string | null {
  const values = (wrapper.params ?? []).map((name) =>
    url.searchParams.get(name),
  );
  return values.find((value): value is string => Boolean(value)) ?? null;
}

function destinationAfterToken(url: URL): string | null {
  const encoded = url.pathname
    .split("/")
    .slice(PATH_SEGMENTS_BEFORE_DESTINATION)
    .join("/");
  return encoded ? decodeOrNull(encoded) : null;
}

function destinationInProofpointV2(
  url: URL,
  wrapper: LinkWrapper,
): string | null {
  const escaped = destinationInParams(url, wrapper);
  if (!escaped) return null;
  const percentEncoded = PROOFPOINT_V2_ESCAPES.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    escaped,
  );
  return decodeOrNull(percentEncoded);
}

function destinationInProofpointV3(url: URL): string | null {
  const start = url.href.indexOf(PROOFPOINT_V3_START);
  const end = url.href.lastIndexOf(PROOFPOINT_V3_END);
  if (start < 0 || end <= start) return null;
  return url.href.slice(start + PROOFPOINT_V3_START.length, end);
}

const DESTINATION_READERS: Record<
  LinkWrapperEncoding,
  (url: URL, wrapper: LinkWrapper) => string | null
> = {
  [LINK_WRAPPER_ENCODINGS.QUERY_PARAM]: destinationInParams,
  [LINK_WRAPPER_ENCODINGS.PATH_AFTER_TOKEN]: destinationAfterToken,
  [LINK_WRAPPER_ENCODINGS.PROOFPOINT_V2]: destinationInProofpointV2,
  [LINK_WRAPPER_ENCODINGS.PROOFPOINT_V3]: destinationInProofpointV3,
};

/** Peel every known wrapper off a link, outermost first. */
export function unwrapLink(href: string): UnwrappedLink {
  const wrappers: string[] = [];
  let current = href.trim().replace(ENCODED_AMPERSAND_PATTERN, "&");
  for (let depth = 0; depth < MAX_LINK_UNWRAP_DEPTH; depth++) {
    const url = parseWebUrl(current);
    const wrapper = url ? findWrapper(url) : undefined;
    if (!url || !wrapper) return { url: current, wrappers, isOpaque: false };
    const destination = DESTINATION_READERS[wrapper.encoding](url, wrapper);
    if (!destination || !parseWebUrl(destination)) {
      return { url: current, wrappers, isOpaque: true };
    }
    wrappers.push(wrapper.service);
    current = destination.trim();
  }
  const innermost = parseWebUrl(current);
  return {
    url: current,
    wrappers,
    isOpaque: Boolean(innermost && findWrapper(innermost)),
  };
}

/** Lower-cased hostname a link finally opens, or null for non-web links. */
export function destinationHostOf(href: string): string | null {
  const destination = parseWebUrl(unwrapLink(href).url);
  return destination ? destination.hostname.toLowerCase() : null;
}

/**
 * The text with every wrapped link replaced by its destination. The model
 * then reads where a link goes instead of a 400-character gateway token, and
 * the body preview it gets is not used up by those tokens.
 */
export function unwrapLinksInText(text: string): string {
  return text.replace(URL_IN_TEXT_PATTERN, (link) => unwrapLink(link).url);
}

/** Wrapper services the links in these texts pass through, once each. */
export function findLinkWrapperServices(
  texts: ReadonlyArray<string | null | undefined>,
): string[] {
  const services = texts
    .flatMap((text) => text?.match(URL_IN_TEXT_PATTERN) ?? [])
    .flatMap((link) => unwrapLink(link).wrappers);
  return [...new Set(services)];
}
