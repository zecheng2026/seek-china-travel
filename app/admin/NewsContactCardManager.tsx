"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../utils/supabase/client";
import { optimizePhotoUpload } from "../../utils/optimizePhotoUpload";
import {
  DEFAULT_NEWS_CONTACT, NEWS_CONTACT_SECTION_KEY, isNewsContactUrl, normalizeNewsContact,
  parseNewsContact, validateNewsContact, type NewsContactConfig,
} from "../../utils/newsContactConfig";
import MediaPicker from "./MediaPicker";

export default function NewsContactCardManager() {
  const supabase = useMemo(() => createClient(), []);
  const [config, setConfig] = useState<NewsContactConfig>({ ...DEFAULT_NEWS_CONTACT });
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setError("");
    async function load() {
      try {
        const { data, error } = await supabase.from("homepage_sections")
          .select("content").eq("section_key", NEWS_CONTACT_SECTION_KEY).maybeSingle();
        if (error) throw error;
        const next = parseNewsContact(data?.content);
        if (!cancelled) {
          setConfig(next);
          setReady(true);
        }
      } catch (error) {
        if (!cancelled) setError("读取新闻侧边栏设置失败，请重试后再修改。");
        console.error("Could not load news contact configuration", error);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [supabase, attempt]);

  function update(key: keyof NewsContactConfig, value: string) {
    setConfig(prev => ({ ...prev, [key]: value }));
    setNotice("");
  }

  async function upload(file?: File) {
    if (!file || !ready || saving || uploading) return;
    setNotice("");
    setError("");
    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
      setError("请选择 JPG、PNG、WebP 或 AVIF 图片。");
      return;
    }
    setUploading(true);
    try {
      const optimized = await optimizePhotoUpload(file);
      const safe = optimized.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      const path = "travel-news/contact-" + Date.now() + "-" + safe;
      const { error } = await supabase.storage.from("website-media").upload(path, optimized);
      if (error) throw error;
      update("imageUrl", supabase.storage.from("website-media").getPublicUrl(path).data.publicUrl);
      setNotice("图片已上传，请点击保存新闻侧边栏。");
    } catch (error) {
      setError("图片上传失败：" + (error instanceof Error ? error.message : String(error)));
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    if (!ready || saving || uploading) return;
    setNotice("");
    setError("");
    const next = normalizeNewsContact(config);
    const validation = validateNewsContact(next);
    if (validation) {
      setError(validation);
      return;
    }
    setSaving(true);
    try {
      // Match the existing Contact Us CMS pattern without touching its row.
      const { data, error: lookupError } = await supabase.from("homepage_sections")
        .select("id").eq("section_key", NEWS_CONTACT_SECTION_KEY).maybeSingle();
      if (lookupError) throw lookupError;
      const payload = {
        section_key: NEWS_CONTACT_SECTION_KEY,
        section_name: "旅游新闻侧边栏联系卡片",
        title: "News Contact Card",
        content: JSON.stringify(next),
        is_active: true,
      };
      const result = data?.id
        ? await supabase.from("homepage_sections").update(payload).eq("id", data.id).select("id").single()
        : await supabase.from("homepage_sections").insert(payload).select("id").single();
      if (result.error) throw result.error;
      setConfig(next);
      setNotice("新闻侧边栏已保存。刷新任意旅游新闻详情页即可查看更新。");
    } catch (error) {
      setError("保存失败：" + (error && typeof error === "object" && "message" in error ? String(error.message) : String(error)));
    } finally {
      setSaving(false);
    }
  }

  const busy = saving || uploading;
  const field = (label: string, key: keyof NewsContactConfig, rows?: number) => (
    <label><span>{label}</span>{rows
      ? <textarea rows={rows} value={config[key]} onChange={e => update(key, e.target.value)}/>
      : <input value={config[key]} onChange={e => update(key, e.target.value)}/>}</label>
  );

  return (
    <section className="adminPanel">
      <header>
        <div>
          <h2>旅游新闻侧边栏联系卡片</h2>
          <p>统一管理所有旅游新闻详情页右侧的 Get in Touch 卡片，不影响 Contact Us 页面和普通旅行攻略。</p>
        </div>
        <a href="/china-travel-updates" target="_blank" rel="noreferrer">查看旅游新闻 ↗</a>
      </header>
      <div className="destinationCard">
        {!ready ? (
          error ? <><p role="alert">{error}</p><button type="button" onClick={() => setAttempt(n => n + 1)}>重新读取</button></>
            : <p role="status">正在读取新闻侧边栏设置…</p>
        ) : (
          <>
            <fieldset disabled={busy} style={{ padding: 0, margin: 0, border: 0, minWidth: 0 }}>
              <div className="destinationFormGrid">
                {field("卡片标题", "title")}
                {field("介绍文字", "description", 3)}
                <div style={{ gridColumn: "1/-1", minWidth: 0 }}>
                  {field("背景图片地址", "imageUrl")}
                  {isNewsContactUrl(config.imageUrl) && <img src={config.imageUrl} alt="新闻侧边栏背景预览" style={{ display: "block", width: "100%", maxWidth: 360, height: 140, objectFit: "cover", borderRadius: 8, margin: "10px 0" }}/>}
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
                    <label style={{ display: "inline-flex", width: "auto", padding: "7px 12px", border: "1px solid #cbd5e1", borderRadius: 7, background: "#f8fafc", color: "#163b60", cursor: "pointer" }}>
                      {uploading ? "正在上传…" : "上传新图片"}
                      <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" style={{ display: "none" }} onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; void upload(file); }}/>
                    </label>
                    <MediaPicker onSelect={url => update("imageUrl", url)}/>
                  </div>
                </div>
                {field("WhatsApp（含国家区号）", "whatsapp")}
                {field("WhatsApp 标题", "whatsappLabel")}
                {field("WhatsApp 回复时间说明", "whatsappResponse")}
                {field("Email 地址", "email")}
                {field("Email 标题", "emailLabel")}
                {field("Email 回复时间说明", "emailResponse")}
                <div style={{ gridColumn: "1/-1" }}>{field("服务优势（每行一条）", "benefits", 5)}</div>
                {field("底部按钮文字", "buttonLabel")}
                {field("底部按钮链接", "buttonHref")}
              </div>
            </fieldset>
            {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
            {notice && <p className="tourSuccess" role="status">{notice}</p>}
            <button type="button" className="adminPrimary" disabled={busy} onClick={() => void save()}>
              {saving ? "正在保存…" : "保存新闻侧边栏"}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
