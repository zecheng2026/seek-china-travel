export const NEWS_CONTACT_SECTION_KEY = "page:news-contact";

export const DEFAULT_NEWS_CONTACT = {
  title: "Get in Touch",
  description: "We’re here to help you plan your perfect trip to China.",
  imageUrl: "https://images.unsplash.com/photo-1508804185872-d7badad00f7d?auto=format&fit=crop&w=700&q=80",
  whatsapp: "+86 18807449678",
  whatsappLabel: "Chat on WhatsApp",
  whatsappResponse: "Quick response within 24 hours",
  email: "feiwu2879@gmail.com",
  emailLabel: "Send us an email",
  emailResponse: "We’ll reply within 24 hours",
  benefits: [
    "Private, tailor-made journeys",
    "China-based travel specialists",
    "No unnecessary shopping stops",
    "Clear pricing, no hidden fees",
    "We usually reply within 24 hours.",
  ].join("\n"),
  buttonLabel: "Plan Your China Trip",
  buttonHref: "/quote",
};

export type NewsContactConfig = typeof DEFAULT_NEWS_CONTACT;

export function whatsappHref(phone: string): string {
  return "https://wa.me/" + phone.replace(/\D/g, "");
}

function validPhone(phone: string): boolean {
  return /^\+?[1-9][\d ()-]+$/.test(phone) && /^\d{7,15}$/.test(phone.replace(/\D/g, ""));
}

function validEmail(email: string): boolean {
  return /^[^\s@<>:?#%&]+@[^\s@<>:?#%&]+\.[^\s@<>:?#%&]+$/.test(email);
}

// Allow site-relative routes and HTTPS URLs, but never executable or protocol-relative URLs.
export function isNewsContactUrl(url: string): boolean {
  if (/[\s\\\u0000-\u001f\u007f]/.test(url)) return false;
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  if (!/^https:\/\//i.test(url)) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && !!parsed.hostname && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function normalizeNewsContact(config: NewsContactConfig): NewsContactConfig {
  const result = { ...config };
  for (const key of Object.keys(result) as (keyof NewsContactConfig)[]) {
    result[key] = result[key].trim();
  }
  result.benefits = newsContactBenefits(result).join("\n");
  return result;
}

export function newsContactBenefits(config: NewsContactConfig): string[] {
  return config.benefits.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}

export function validateNewsContact(config: NewsContactConfig): string | null {
  if (!config.title.trim() || !config.description.trim() || !config.buttonLabel.trim()
    || !config.whatsappLabel.trim() || !config.emailLabel.trim()
    || !config.whatsappResponse.trim() || !config.emailResponse.trim()) {
    return "请填写标题、介绍文字、联系说明和按钮文字。";
  }
  if (!validPhone(config.whatsapp)) return "WhatsApp 请填写含国家区号的国际号码，例如 +86 18807449678。";
  if (!validEmail(config.email)) return "请输入有效的 Email 地址。";
  if (!isNewsContactUrl(config.imageUrl)) return "图片地址必须是 HTTPS 链接或站内路径。";
  if (!isNewsContactUrl(config.buttonHref)) return "按钮链接必须是 HTTPS 链接或站内路径，例如 /quote。";
  return null;
}

/** Accept existing CMS string or JSON content; preserve defaults for missing or unsafe fields. */
export function parseNewsContact(raw: unknown): NewsContactConfig {
  if (raw == null) return { ...DEFAULT_NEWS_CONTACT };
  const value: unknown = typeof raw === "string" ? JSON.parse(raw) : raw;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid news contact configuration");
  }
  const record = value as Record<string, unknown>;
  const result = { ...DEFAULT_NEWS_CONTACT };
  for (const key of Object.keys(result) as (keyof NewsContactConfig)[]) {
    const val = record[key];
    if (typeof val === "string" && (val.trim() || key === "benefits")) {
      result[key] = val.trim();
    }
  }
  if (!validPhone(result.whatsapp)) result.whatsapp = DEFAULT_NEWS_CONTACT.whatsapp;
  if (!validEmail(result.email)) result.email = DEFAULT_NEWS_CONTACT.email;
  if (!isNewsContactUrl(result.imageUrl)) result.imageUrl = DEFAULT_NEWS_CONTACT.imageUrl;
  if (!isNewsContactUrl(result.buttonHref)) result.buttonHref = DEFAULT_NEWS_CONTACT.buttonHref;
  return result;
}
