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
    const response = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        msgtype: "markdown",
        markdown: {
          content: `**SCT 新官网咨询 · 待认领**\n>请登录官网后台查看咨询并认领。\n[打开咨询](${adminUrl.href})`,
        },
      }),
      signal: AbortSignal.timeout(4000),
    });
    const result = await response.json().catch(() => null);
    if (response.ok && result?.errcode === 0) return new Response(null, { status: 204 });
    console.error("WeCom inquiry message rejected", record.id, response.status, result?.errcode);
  } catch {
    console.error("WeCom inquiry message request failed", record.id);
  }
  return new Response("Group notification delivery failed", { status: 502 });
});
