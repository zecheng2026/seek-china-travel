export const CONSENT_KEY = "sct_optional_consent_v1";
export const CONSENT_EVENT = "sct-consent-change";
export function getConsent(): "accepted" | "rejected" | null {
  if (typeof window === "undefined") return null;
  try { const v = localStorage.getItem(CONSENT_KEY); return v === "accepted" || v === "rejected" ? v : null; } catch { return null; }
}
export function setConsent(value: "accepted" | "rejected") {
  try { localStorage.setItem(CONSENT_KEY, value); } catch {}
  if (value === "rejected") {
    try { sessionStorage.removeItem("sct_marketing_attribution_v1"); } catch {}
    const w = window as Window & {fbq?: (...args: string[]) => void};
    try { w.fbq?.("consent", "revoke"); } catch {}
    for (const name of ["_fbp", "_fbc"]) {
      document.cookie = name + "=; Max-Age=0; path=/";
      document.cookie = name + "=; Max-Age=0; path=/; domain=" + location.hostname;
      if (location.hostname.endsWith("seekchinatravel.com")) document.cookie = name + "=; Max-Age=0; path=/; domain=.seekchinatravel.com";
    }
  }
  window.dispatchEvent(new Event(CONSENT_EVENT));
}
