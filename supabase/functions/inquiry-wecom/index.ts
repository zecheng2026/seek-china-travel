function inquirySummary(record: Record<string, unknown>, url: string) {
  const fields = [
    ["姓名", record.full_name],
    ["WhatsApp", record.whatsapp],
    ["电话", record.phone === record.whatsapp ? null : record.phone],
    ["邮箱", record.email],
    ["国家", record.country],
    ["咨询线路", record.destination],
    ["出行日期", record.travel_date],
    ["日期灵活", typeof record.flexible_dates === "boolean" ? (record.flexible_dates ? "是" : "否") : null],
    ["成人", record.adults],
    ["儿童", record.children],
    ["行程天数", record.trip_days],
    ["预算", record.budget],
    ["提交时间", record.created_at],
  ];
  const message = String(record.message ?? "")
    .split(/(?:^|\n\n)Marketing attribution:\s*\n/)[0]
    .split("\n\n")
    .filter(part => !/^(Form location:|Phone format:|Email: format check passed|Email: not provided)/.test(part))
    .join("\n\n")
    .trim();
  const details = fields.filter(([, value]) => value != null && value !== "")
    .map(([label, value]) => `${label}：${value}`);

  return ["SCT 新官网咨询 · 待认领", `打开咨询：${url}`, ...details, message]
    .filter(Boolean).join("\n");
}

// WeCom limits text content to 2048 bytes. Keep the lookup link on each continuation.
function messageParts(summary: string, url: string) {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  const continuation = `SCT 官网咨询（续）\n${url}\n`;
  let part = "";
  let bytes = 0;
  for (const character of summary) {
    const size = encoder.encode(character).length;
    if (bytes + size > 2048) {
      parts.push(part);
      part = continuation;
      bytes = encoder.encode(part).length;
    }
    part += character;
    bytes += size;
  }
  return [...parts, part];
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response(null, { status: 405 });

  const secret = Deno.env.get("INQUIRY_WEBHOOK_SECRET");
  if (!secret || request.headers.get("x-inquiry-webhook-secret") !== secret) {
    return new Response(null, { status: 401 });
  }

  const event = await request.json().catch(() => null);
  if (!event) return new Response(null, { status: 400 });
  const record = event.record;
  if (event.type !== "INSERT" || event.schema !== "public" || event.table !== "inquiries"
      || record?.source !== "website" || record.status !== "new" || record.assigned_to != null) {
    return new Response(null, { status: 204 });
  }
  if (typeof record.id !== "string" || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(record.id)) {
    return new Response(null, { status: 400 });
  }

  const webhook = Deno.env.get("WECOM_INQUIRY_WEBHOOK_URL");
  if (!webhook) return new Response("Missing group webhook configuration", { status: 503 });

  const adminUrl = new URL("/admin", Deno.env.get("SCT_ADMIN_ORIGIN") || "https://seekchinatravel.com");
  adminUrl.searchParams.set("inquiry", record.id);

  try {
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const projectUrl = Deno.env.get("SUPABASE_URL");
    if (!serviceKey || !projectUrl) return new Response(null, { status: 503 });

    const recipientResponse = await fetch(new URL("/rest/v1/rpc/next_wecom_inquiry_recipient", projectUrl), {
      method: "POST",
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ inquiry: record.id }),
      signal: AbortSignal.timeout(3000),
    });
    if (!recipientResponse.ok) {
      console.error("WeCom recipient lookup failed", record.id, recipientResponse.status);
      return new Response(null, { status: 502 });
    }
    const recipient: string | null = await recipientResponse.json();
    const messages = recipient
      ? messageParts(inquirySummary(record, adminUrl.href), adminUrl.href).map((content, index) => ({
        msgtype: "text",
        text: { content, mentioned_list: index === 0 ? [recipient] : [] },
      }))
      : [{
        msgtype: "markdown",
        markdown: { content: `**SCT 新官网咨询 · 待认领**\n>请登录官网后台查看咨询并认领。\n[打开咨询](${adminUrl.href})` },
      }];

    for (const message of messages) {
      const response = await fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(message),
        signal: AbortSignal.timeout(4000),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.errcode !== 0) {
        console.error("WeCom inquiry message rejected", record.id, response.status, result?.errcode);
        return new Response("Group notification delivery failed", { status: 502 });
      }
    }
    return new Response(null, { status: 204 });
  } catch {
    console.error("WeCom inquiry message request failed", record.id);
    return new Response("Group notification delivery failed", { status: 502 });
  }
});
