import { MAX_LINK_UNWRAP_DEPTH } from "../constants/phishing.constants";
import {
  wrapWithCiscoSecureEmail,
  wrapWithGoogleRedirect,
} from "./__fixtures__/phishing-emails.fixture";
import {
  destinationHostOf,
  findLinkWrapperServices,
  unwrapLink,
  unwrapLinksInText,
} from "./link-unwrap";

const DESTINATION = "https://app.example.com/booking/abc?x=1&y=2";

describe("unwrapLink", () => {
  it("leaves an ordinary link alone", () => {
    expect(unwrapLink(DESTINATION)).toEqual({
      url: DESTINATION,
      wrappers: [],
      isOpaque: false,
    });
  });

  it("reads Cisco Secure Email's encoded path", () => {
    expect(unwrapLink(wrapWithCiscoSecureEmail(DESTINATION))).toEqual({
      url: DESTINATION,
      wrappers: ["Cisco Secure Email"],
      isOpaque: false,
    });
  });

  it("peels Cisco off Google Calendar's redirect off the destination", () => {
    const nested = wrapWithCiscoSecureEmail(
      wrapWithGoogleRedirect(DESTINATION),
    );

    expect(unwrapLink(nested)).toEqual({
      url: DESTINATION,
      wrappers: ["Cisco Secure Email", "Google redirect"],
      isOpaque: false,
    });
  });

  it("reads Microsoft Safe Links, including an HTML-escaped ampersand", () => {
    const safeLink = `https://aus01.safelinks.protection.outlook.com/?url=${encodeURIComponent(DESTINATION)}&amp;data=05%7C02&amp;reserved=0`;

    expect(unwrapLink(safeLink).url).toBe(DESTINATION);
  });

  it("reads Proofpoint v2 and v3", () => {
    const v2 =
      "https://urldefense.proofpoint.com/v2/url?u=https-3A__www.example.com_path-3Fa-3D1&d=DwMF&c=abc";
    const v3 =
      "https://urldefense.com/v3/__https://www.example.com/path__;!!abc!def$";

    expect(unwrapLink(v2).url).toBe("https://www.example.com/path?a=1");
    expect(unwrapLink(v3).url).toBe("https://www.example.com/path");
  });

  it("reads Barracuda Link Protection", () => {
    const wrapped = `https://linkprotect.cudasvc.com/url?a=${encodeURIComponent(DESTINATION)}&c=E,1,abc`;

    expect(unwrapLink(wrapped).url).toBe(DESTINATION);
  });

  it("marks a wrapper whose destination is unreadable as opaque", () => {
    expect(unwrapLink("https://secure-web.cisco.com/1TokenOnly")).toEqual({
      url: "https://secure-web.cisco.com/1TokenOnly",
      wrappers: [],
      isOpaque: true,
    });
    expect(
      unwrapLink(
        "https://nam02.safelinks.protection.outlook.com/?url=not-a-url",
      ).isOpaque,
    ).toBe(true);
  });

  it("does not treat a lookalike host as a wrapper", () => {
    const lookalike = `https://secure-web.cisco.com.evil.example/x/${encodeURIComponent(DESTINATION)}`;

    expect(unwrapLink(lookalike)).toEqual({
      url: lookalike,
      wrappers: [],
      isOpaque: false,
    });
  });

  it("stops after a bounded number of nested wrappers", () => {
    let link = DESTINATION;
    for (let depth = 0; depth <= MAX_LINK_UNWRAP_DEPTH; depth++) {
      link = wrapWithGoogleRedirect(link);
    }

    expect(unwrapLink(link).isOpaque).toBe(true);
  });
});

describe("destinationHostOf", () => {
  it("is the destination's host, not the wrapper's", () => {
    expect(destinationHostOf(wrapWithCiscoSecureEmail(DESTINATION))).toBe(
      "app.example.com",
    );
  });

  it("is null for a link that is not a web link", () => {
    expect(destinationHostOf("mailto:someone@example.com")).toBeNull();
  });
});

describe("unwrapLinksInText", () => {
  it("replaces each wrapped link with its destination", () => {
    const text = `Reschedule: ${DESTINATION}<${wrapWithCiscoSecureEmail(DESTINATION)}>`;

    expect(unwrapLinksInText(text)).toBe(
      `Reschedule: ${DESTINATION}<${DESTINATION}>`,
    );
  });
});

describe("findLinkWrapperServices", () => {
  it("names each wrapper once across the text and HTML bodies", () => {
    const wrapped = wrapWithCiscoSecureEmail(DESTINATION);

    expect(
      findLinkWrapperServices([
        `see ${wrapped}`,
        `<a href="${wrapWithCiscoSecureEmail(wrapWithGoogleRedirect(DESTINATION))}">x</a>`,
        null,
      ]),
    ).toEqual(["Cisco Secure Email", "Google redirect"]);
  });
});
