# 企业微信咨询认领

官网表单成功写入 `public.inquiries` 后，数据库 Webhook 调用 Edge Function。群消息只含后台链接，规划师使用已有后台账号登录后查看并认领。认领时数据库只更新仍是新询盘且无人认领的记录。

## 配置

1. 在企业微信内部群添加自定义消息推送，获取机器人 Webhook URL。
2. 在 Supabase Edge Function Secrets 中保存 `WECOM_INQUIRY_WEBHOOK_URL`，并将一个独立的高强度随机值保存为 `INQUIRY_WEBHOOK_SECRET`。可设置 `SCT_ADMIN_ORIGIN` 将群消息链接指向测试网站。
3. 部署 `inquiry-wecom` Edge Function，关闭网关 JWT 校验，例如运行 `supabase functions deploy inquiry-wecom --no-verify-jwt`。函数通过专用请求头验证调用。
4. 在 Supabase Database Webhooks 中为 `public.inquiries` 的 INSERT 事件创建一条 HTTP POST Webhook，地址为部署后的 `/functions/v1/inquiry-wecom`，请求头 `x-inquiry-webhook-secret` 的值与函数密钥一致。
5. 提交一条测试咨询，验证群里出现入口。用两个有后台权限的账号打开同一条咨询并认领，确认只记录一个负责人。测试成功后在后台删除测试咨询。

推送失败会在函数日志中以咨询 ID 记录，线索仍在客户咨询列表。当前没有自动重推。认领功能沿用客户咨询现有的数据库权限。
