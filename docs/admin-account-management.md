# Minimal administrator account management

Approved scope: independent staff accounts, identical existing business permissions, owner-only account administration. No role matrix or per-section permissions.

## Compatibility
- Preserve public.admin_users and existing is_admin() and business RLS policies. New staff use role='admin', is_active=true.
- Preserve existing login credentials and all existing business data. No public frontend, inquiry, tracking, SEO or storage policy changes.
- Identify the existing owner by verified immutable Auth user UUID, configured only on trusted backend. Never infer ownership from the first login or client metadata.
- Add owner-only management endpoint using trusted server/Edge Function and Auth Admin API. Validate caller JWT, owner UUID and active admin membership for every operation. Never expose service credentials.
- List accounts, invite/create independent accounts, reset password via recovery, disable/restore and revoke administrator membership. Protect owner from all destructive operations. Prefer revocation over permanent Auth deletion to preserve references and history.
- Display name and last sign-in where available. Record management operations without passwords or tokens.
- Keep UI changes confined to admin navigation and account manager; non-owner cannot invoke management operations even by direct API calls.
- Audit existing privileged RPCs and policies for inactive-account bypass before promising immediate revocation; do not silently broaden business permissions.
- Test on isolated staging: existing owner login, staff login, owner-only operations, disabled staff, public inquiry, public pages and rollback. No production migration or deployment without review.

Implementation committed: admin-accounts Edge Function, owner capability check, independent account manager. Passwords are set by owner (12+ characters), not email recovery. Removal is reversible membership deactivation. Before deployment configure SCT_OWNER_USER_ID as verified existing owner UUID in staging function secrets. Deploy function only to staging, test owner and non-owner direct calls, verify disabled account access across all existing RPCs and storage policies, and confirm production deployment order. No production changes. Do not merge until checks pass.
