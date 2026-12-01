# Administrator management rollout

Current production inspection: public.admin_users has user_id, role, is_active, created_at; one record exists. public.is_admin() checks active role = admin. Existing content, inquiry, customer, booking and storage policies depend on it.

## Required implementation before merge
- Preserve existing active administrator as owner; verify identity and recovery access before migration.
- Add owner-only account management via a trusted server or Edge Function using Auth Admin API; validate caller JWT and current database membership on every request. Never expose service role credentials.
- Invite users by email, list accounts, change role, disable or revoke access, reset via recovery email. Preserve audit history and prevent self-removal and removal of the last owner with transactional safeguards.
- Enforce role-specific access in database policies, storage and privileged RPCs, not just navigation. Audit review moderation, notifications, media tags and shared homepage settings separately.
- Gate admin UI by active membership. Public inquiry submission and public content reads must remain unchanged.
- Test owner, ordinary admin, planner, editor, disabled account, unauthenticated visitor and existing sessions on isolated staging before production migration.
- Do not merge until implementation, policy tests and recovery procedure are complete.

This draft is a planning checkpoint, not a working administrator feature. No production changes have been applied.
