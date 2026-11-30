import {getConsent} from "./privacy-consent";
const STORAGE_KEY = "sct_marketing_attribution_v1";
const PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"] as const;
type Attribution = Partial<Record<(typeof PARAMS)[number], string>> & {
  landing_page?: string;
  referrer_host?: string;
};

function readStoredAttribution(): Attribution {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Attribution) : {};
  } catch {
    return {};
  }
}

/** Capture ad parameters on the first landing page and retain them during this tab's visit. */
export function captureMarketingAttribution(): void {
  if (typeof window === "undefined" || getConsent() === "rejected") return;
  const params = new URLSearchParams(window.location.search);
  const incoming: Attribution = {};
  for (const key of PARAMS) {
    const value = params.get(key)?.trim().slice(0, 300);
    if (value) incoming[key] = value;
  }
  try { if(document.referrer) incoming.referrer_host=new URL(document.referrer).hostname; } catch {}

  const existing = readStoredAttribution();
  const next: Attribution = {
    ...incoming,
    ...existing,
    ...Object.fromEntries(
      Object.entries(incoming).filter(([key]) => !existing[key as keyof Attribution]),
    ),
    landing_page:
      existing.landing_page ||
      (window.location.pathname + "?" + new URLSearchParams(Object.entries(incoming)).toString()).slice(0, 1000),
  };
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Attribution is optional; storage restrictions must never block an inquiry.
  }
}

export function getMarketingAttributionNote(): string {
  if (typeof window === "undefined" || getConsent() === "rejected") return "";
  captureMarketingAttribution();
  const attribution = readStoredAttribution();
  const labels: Array<[keyof Attribution, string]> = [
    ["utm_source", "Source"],
    ["utm_medium", "Medium"],
    ["utm_campaign", "Campaign"],
    ["utm_content", "Ad content"],
    ["utm_term", "Ad term"],
    ["fbclid", "Facebook click ID"],
    ["gclid", "Google click ID"],
    ["referrer_host", "Referrer host"],
    ["landing_page", "Landing page"],
  ];
  const lines = labels
    .filter(([key]) => Boolean(attribution[key]))
    .map(([key, label]) => label + ": " + attribution[key]);
  return lines.length ? "Marketing attribution:\n" + lines.join("\n") : "";
}

/** Emits a standard Lead event only when a Meta Pixel is already installed on the page. */
export function trackMetaLead(): void {
  if (typeof window === "undefined" || getConsent() === "rejected") return;
  const pixelWindow = window as Window & {
    fbq?: (command: string, event: string) => void;
  };
  if (typeof pixelWindow.fbq === "function") {
    try { pixelWindow.fbq("track", "Lead"); } catch { /* Tracking must not interrupt inquiry success. */ }
  }
}

export function withMarketingAttribution(message: string): string {
  const note = getMarketingAttributionNote();
  if (!note) return message;
  const separator = message ? "\n\n" : "";
  const availableMessageLength = Math.max(0, 5000 - separator.length - note.length);
  return message.length > availableMessageLength ? message : message + separator + note;
}
