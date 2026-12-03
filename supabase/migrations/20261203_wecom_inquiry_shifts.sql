create or replace function public.next_wecom_inquiry_recipient(inquiry uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  roster jsonb;
  previous_user text;
  previous_position bigint;
  local_time text;
  recipient text;
begin
  select members, last_user_id into roster, previous_user
    from public.wecom_inquiry_settings where id for update;

  select user_id into recipient from public.wecom_inquiry_notifications
    where inquiry_id = inquiry;
  if found then return recipient; end if;

  select position into previous_position
    from jsonb_array_elements(roster) with ordinality as entry(member, position)
    where member ->> 'userId' = previous_user
    order by position limit 1;

  local_time := to_char(clock_timestamp() at time zone 'Asia/Shanghai', 'HH24:MI');

  select member ->> 'userId' into recipient
    from jsonb_array_elements(roster) with ordinality as entry(member, position)
    cross join lateral (
      select nullif(member ->> 'shiftStart', '') as starts,
             nullif(member ->> 'shiftEnd', '') as ends
    ) as shift
    where member -> 'enabled' = 'true'::jsonb
      and (member ->> 'userId') ~ '^[a-zA-Z0-9@_.-]{1,64}$'
      and lower(member ->> 'userId') <> '@all'
      and (
        (starts is null and ends is null)
        or (
          starts ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
          and ends ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
          and case
            when starts < ends then local_time >= starts and local_time < ends
            when starts > ends then local_time >= starts or local_time < ends
            else false
          end
        )
      )
    order by position <= coalesce(previous_position, 0), position
    limit 1;

  insert into public.wecom_inquiry_notifications (inquiry_id, user_id) values (inquiry, recipient);
  if recipient is not null then
    update public.wecom_inquiry_settings set last_user_id = recipient where id;
  end if;
  return recipient;
end;
$$;
