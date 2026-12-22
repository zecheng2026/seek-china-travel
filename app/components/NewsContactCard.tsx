"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../utils/supabase/client";
import {
  DEFAULT_NEWS_CONTACT, NEWS_CONTACT_SECTION_KEY, newsContactBenefits,
  parseNewsContact, whatsappHref,
} from "../../utils/newsContactConfig";

export default function NewsContactCard() {
  const supabase = useMemo(() => createClient(), []);
  const [config, setConfig] = useState(DEFAULT_NEWS_CONTACT);

  useEffect(() => {
    let cancelled = false;
    // Fetch at runtime so CMS saves take effect without a new static deployment.
    async function load() {
      try {
        const { data, error } = await supabase.from("homepage_sections")
          .select("content").eq("section_key", NEWS_CONTACT_SECTION_KEY)
          .eq("is_active", true).maybeSingle();
        if (error) throw error;
        const next = parseNewsContact(data?.content);
        if (!cancelled) setConfig(next);
      } catch (error) {
        console.warn("News contact settings could not be loaded", error);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [supabase]);

  return (
    <div className="newsContactCard">
      <div className="newsContactVisual">
        <img src={config.imageUrl} alt="China travel scenery" loading="lazy" />
        <div><h3>{config.title}</h3><p>{config.description}</p></div>
      </div>
      <a className="newsContactMethod newsContactWhatsapp" href={whatsappHref(config.whatsapp)} target="_blank" rel="noreferrer">
        <span className="newsContactIcon" aria-hidden="true">☎</span>
        <span><strong>{config.whatsappLabel}</strong><small>{config.whatsappResponse}</small><b>{config.whatsapp}</b></span>
        <span className="newsContactArrow" aria-hidden="true">→</span>
      </a>
      <a className="newsContactMethod newsContactEmail" href={"mailto:" + config.email}>
        <span className="newsContactIcon" aria-hidden="true">✉</span>
        <span><strong>{config.emailLabel}</strong><small>{config.emailResponse}</small><b>{config.email}</b></span>
        <span className="newsContactArrow" aria-hidden="true">→</span>
      </a>
      {!!newsContactBenefits(config).length && (
        <ul className="newsContactBenefits">
          {newsContactBenefits(config).map((benefit, i) => <li key={i}>{benefit}</li>)}
        </ul>
      )}
      <Link href={config.buttonHref} className="newsContactQuote">{config.buttonLabel} <span aria-hidden="true">→</span></Link>
    </div>
  );
}
