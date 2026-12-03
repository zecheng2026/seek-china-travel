"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../utils/supabase/client";

type Member = { userId: string; name: string; enabled: boolean; shiftStart?: string; shiftEnd?: string };

export default function WeComRoster({ onClose }: { onClose: () => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [members, setMembers] = useState<Member[] | null>(null);
  const [savedMembers, setSavedMembers] = useState<Member[]>([]);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { data, error } = await supabase.from("wecom_inquiry_settings")
        .select("members").eq("id", true).single();
      if (cancelled) return;
      if (error) setNotice("无法读取分单设置：" + error.message);
      else {
        setMembers(data.members);
        setSavedMembers(data.members);
      }
    })();
    return () => { cancelled = true; };
  }, [supabase]);

  function edit(index: number, patch: Partial<Member>) {
    setMembers(previous => previous?.map((member, i) => i === index ? { ...member, ...patch } : member) ?? null);
  }

  function move(index: number, direction: number) {
    if (!members) return;
    const reordered = [...members];
    const [member] = reordered.splice(index, 1);
    reordered.splice(index + direction, 0, member);
    setMembers(reordered);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!members || saving) return;
    const updated = members.map(member => ({ ...member, userId: member.userId.trim(), name: member.name.trim() }));
    const ids = updated.map(member => member.userId.toLowerCase());
    if (updated.some(member => !member.name || !/^[a-zA-Z0-9@_.-]{1,64}$/.test(member.userId) || member.userId.toLowerCase() === "@all")
        || new Set(ids).size !== ids.length) {
      setNotice("请填写每位成员的姓名及有效且唯一的企业微信账号。");
      return;
    }
    const timeFormat = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;
    if (updated.some(({ shiftStart, shiftEnd }) => {
      if (!shiftStart && !shiftEnd) return false;
      return !timeFormat.test(shiftStart ?? "") || !timeFormat.test(shiftEnd ?? "") || shiftStart === shiftEnd;
    })) {
      setNotice("请同时填写上班和下班时间，且两者不能相同。全天接单请留空。");
      return;
    }
    setSaving(true);
    const { data, error } = await supabase.from("wecom_inquiry_settings")
      .update({ members: updated }).eq("id", true).eq("members", JSON.stringify(savedMembers))
      .select("members").maybeSingle();
    if (error) setNotice("保存失败：" + error.message);
    else if (!data) setNotice("名单已被其他管理员更新。请关闭后重新打开，查看最新名单。");
    else {
      setMembers(data.members);
      setSavedMembers(data.members);
      setNotice("轮转名单已保存。");
    }
    setSaving(false);
  }

  return (
    <section className="adminPanel">
      <header>
        <div><h2>企业微信分单设置</h2><p>机器人按名单从上到下轮流 @ 已启用的成员。时间按北京时间，每天重复。两项留空表示全天接单，下班早于上班表示跨午夜。</p></div>
        <button type="button" onClick={onClose}>返回客户咨询</button>
      </header>
      {!members && !notice && <p role="status">正在读取名单…</p>}
      {notice && <p role="status">{notice}</p>}
      {members && <form onSubmit={save}>
        <fieldset disabled={saving}>
          <legend>轮转名单</legend>
          {members.length === 0 && <p>暂无成员。添加成员后，新咨询将按顺序提醒。</p>}
          {members.map((member, index) => (
            <div className="destinationCard" key={index}>
              <div className="recordActions">
                <span>第 {index + 1} 位</span>
                <label>姓名 <input required maxLength={80} value={member.name} onChange={event => edit(index, { name: event.target.value })} /></label>
                <label>企业微信账号（UserID） <input required maxLength={64} value={member.userId} onChange={event => edit(index, { userId: event.target.value })} /></label>
                <label>上班 <input type="time" value={member.shiftStart ?? ""} onChange={event => edit(index, { shiftStart: event.target.value })} /></label>
                <label>下班 <input type="time" value={member.shiftEnd ?? ""} onChange={event => edit(index, { shiftEnd: event.target.value })} /></label>
                <label><input type="checkbox" checked={member.enabled} onChange={event => edit(index, { enabled: event.target.checked })} /> 参与轮转</label>
                <button type="button" disabled={index === 0} onClick={() => move(index, -1)}>上移</button>
                <button type="button" disabled={index === members.length - 1} onClick={() => move(index, 1)}>下移</button>
                <button type="button" onClick={() => setMembers(members.filter((_, i) => i !== index))}>移除</button>
              </div>
            </div>
          ))}
          <div className="recordActions">
            <button type="button" onClick={() => setMembers([...members, { name: "", userId: "", enabled: true }])}>新增成员</button>
            <button type="submit">{saving ? "保存中…" : "保存轮转名单"}</button>
          </div>
        </fieldset>
      </form>}
    </section>
  );
}
