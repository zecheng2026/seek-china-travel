import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_NEWS_CONTACT, NEWS_CONTACT_SECTION_KEY, isNewsContactUrl, newsContactBenefits,
  normalizeNewsContact, parseNewsContact, validateNewsContact, whatsappHref,
} from "../utils/newsContactConfig.ts";

test("missing CMS row retains the current card and working links", () => {
  const config = parseNewsContact(undefined);
  assert.deepEqual(config, DEFAULT_NEWS_CONTACT);
  assert.equal(whatsappHref(config.whatsapp), "https://wa.me/8618807449678");
  assert.equal(newsContactBenefits(config).length, 5);
  assert.equal(config.buttonHref, "/quote");
  assert.equal(validateNewsContact(config), null);
  assert.notEqual(NEWS_CONTACT_SECTION_KEY, "page:contact");
});

test("all fields use saved CMS values and updated contact links", () => {
  const config = {
    title: "Talk to SCT",
    description: "Plan with us",
    imageUrl: "https://example.com/news.webp",
    whatsapp: "+44 7700 900123",
    whatsappLabel: "WhatsApp support",
    whatsappResponse: "Reply today",
    email: "travel@example.com",
    emailLabel: "Email support",
    emailResponse: "Reply tomorrow",
    benefits: "Private tours\nLocal experts",
    buttonLabel: "Contact our team",
    buttonHref: "/contact",
  };
  assert.equal(validateNewsContact(config), null);
  assert.deepEqual(parseNewsContact(JSON.stringify(config)), config);
  assert.deepEqual(parseNewsContact(config), config);
  assert.equal(whatsappHref(config.whatsapp), "https://wa.me/447700900123");
});

test("partial CMS values retain defaults, and blank benefits can be removed", () => {
  const config = parseNewsContact({ title: "Hello", benefits: "", email: 42 });
  assert.equal(config.title, "Hello");
  assert.equal(config.email, DEFAULT_NEWS_CONTACT.email);
  assert.deepEqual(newsContactBenefits(config), []);
});

test("invalid contact links cannot be saved or rendered", () => {
  for (const url of ["javascript:alert(1)", "//example.com", "/\\example.com", "https:example.com", "http://example.com", "https://user:pass@example.com", "https://example.com/\n"]) {
    assert.equal(isNewsContactUrl(url), false, url);
    assert.ok(validateNewsContact({ ...DEFAULT_NEWS_CONTACT, buttonHref: url }));
  }
  assert.equal(isNewsContactUrl("/quote"), true);
  assert.equal(isNewsContactUrl("https://example.com/contact"), true);
  const config = parseNewsContact({
    whatsapp: "123", email: "not an email", buttonHref: "javascript:alert(1)", imageUrl: "data:text/html,test",
  });
  assert.deepEqual(config, DEFAULT_NEWS_CONTACT);
  assert.ok(validateNewsContact({ ...DEFAULT_NEWS_CONTACT, whatsapp: "123" }));
  assert.ok(validateNewsContact({ ...DEFAULT_NEWS_CONTACT, email: "not an email" }));
});

test("normalizes editable values and ignores empty benefit lines", () => {
  const config = normalizeNewsContact({ ...DEFAULT_NEWS_CONTACT, title: "  Get in Touch  ", benefits: " A\r\n\n B " });
  assert.equal(config.title, "Get in Touch");
  assert.equal(config.benefits, "A\nB");
  assert.throws(() => parseNewsContact("invalid JSON"));
  assert.throws(() => parseNewsContact([]));
});
