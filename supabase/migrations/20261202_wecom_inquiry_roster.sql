create table public.wecom_inquiry_settings (
  id boolean primary key default true check (id),
  members jsonb not null default '[]' check (jsonb_typeof(members) = 'array'),
  last_user_id text
);

insert into public.wecom_inquiry_settings default values;

alter table public.wecom_inquiry_settings enable row level security;
revoke all on public.wecom_inquiry_settings from anon, authenticated;
grant select (id, members), update (members) on public.wecom_inquiry_settings to authenticated;

create policy "Admins read WeCom roster" on public.wecom_inquiry_settings
  for select to authenticated using (public.is_admin());
create policy "Admins edit WeCom roster" on public.wecom_inquiry_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create table public.wecom_inquiry_notifications (
  inquiry_id uuid primary key references public.inquiries(id) on delete cascade,
  user_id text
);

alter table public.wecom_inquiry_notifications enable row level security;
revoke all on public.wecom_inquiry_notifications from anon, authenticated;

create function public.next_wecom_inquiry_recipient(inquiry uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  roster jsonb;
  previous_user text;
  active_users text[];
  recipient text;
begin
  select members, last_user_id into roster, previous_user
    from public.wecom_inquiry_settings where id for update;

  select user_id into recipient from public.wecom_inquiry_notifications
    where inquiry_id = inquiry;
  if found then return recipient; end if;

  select array_agg(member ->> 'userId' order by position) into active_users
    from jsonb_array_elements(roster) with ordinality as entry(member, position)
    where member -> 'enabled' = 'true'::jsonb
      and (member ->> 'userId') ~ '^[a-zA-Z0-9@_.-]{1,64}$'
      and lower(member ->> 'userId') <> '@all';

  recipient := coalesce(active_users[array_position(active_users, previous_user) + 1], active_users[1]);
  insert into public.wecom_inquiry_notifications (inquiry_id, user_id) values (inquiry, recipient);
  if recipient is not null then
    update public.wecom_inquiry_settings set last_user_id = recipient where id;
  end if;
  return recipient;
end;
$$;

revoke all on function public.next_wecom_inquiry_recipient(uuid) from public, anon, authenticated;
grant execute on function public.next_wecom_inquiry_recipient(uuid) to service_role;
