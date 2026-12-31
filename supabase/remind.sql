-- Nhắc tập mỗi ngày (web push). Chạy một lần trong SQL Editor; chạy lại cũng không sao.
-- Trình duyệt không đọc hay ghi thẳng hai bảng này được: mọi thứ đi qua Edge Function "remind" (quyền service_role).
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.push_subs (
  endpoint   text primary key,             -- địa chỉ nhận thông báo của một máy
  p256dh     text not null,
  auth       text not null,
  at_min     int  not null check (at_min between 0 and 1439),   -- giờ nhắc, tính bằng phút trong ngày
  tz         text not null,
  lang       text not null default 'vi' check (lang in ('vi','en')),
  last_day   date not null,                -- ngày tập gần nhất, theo giờ của máy
  streak     int  not null default 0,
  note       text,                         -- nốt chậm nhất ở lần tập gần nhất
  note_ms    int,
  last_sent  date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Một dòng duy nhất: cặp khóa ký thông báo (function tự tạo ở lần gọi đầu) và mã để lịch gọi function.
create table if not exists public.push_conf (
  one boolean primary key default true check (one),
  pub text, priv jsonb,
  cron_key text not null default gen_random_uuid()::text || gen_random_uuid()::text
);
insert into public.push_conf default values on conflict do nothing;

alter table public.push_subs enable row level security;
alter table public.push_conf enable row level security;
revoke all on public.push_subs, public.push_conf from public, anon, authenticated;

-- Khóa: lần đầu ghi cặp khóa mới, các lần sau luôn trả về cặp đã có.
create or replace function public.push_keys(p_pub text default null, p_priv jsonb default null)
returns table (pub text, priv jsonb, cron_key text) language plpgsql security definer set search_path = '' as $$
begin
  if p_pub is not null and p_priv is not null then
    update public.push_conf c set pub = p_pub, priv = p_priv where c.pub is null;
  end if;
  return query select c.pub, c.priv, c.cron_key from public.push_conf c;
end $$;

create or replace function public.push_save(p_endpoint text, p_p256dh text, p_auth text, p_at_min int, p_tz text, p_lang text,
  p_last_day date, p_streak int, p_note text, p_note_ms int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_today date := (now() at time zone p_tz)::date;   -- múi giờ sai thì báo lỗi ngay ở đây
begin
  insert into public.push_subs as s (endpoint, p256dh, auth, at_min, tz, lang, last_day, streak, note, note_ms)
  values (p_endpoint, p_p256dh, p_auth, p_at_min, p_tz, p_lang, least(p_last_day, v_today), p_streak, p_note, p_note_ms)
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, at_min = excluded.at_min, tz = excluded.tz,
    lang = excluded.lang, last_day = excluded.last_day, streak = excluded.streak, note = excluded.note, note_ms = excluded.note_ms,
    updated_at = now();
end $$;

create or replace function public.push_off(p_endpoint text) returns void
language sql security definer set search_path = '' as $$ delete from public.push_subs where endpoint = p_endpoint $$;

create or replace function public.push_get(p_endpoint text) returns setof public.push_subs
language sql stable security definer set search_path = '' as $$ select * from public.push_subs where endpoint = p_endpoint $$;

-- Máy nào đến giờ: hôm nay chưa tập, chưa nhắc, ngày nghỉ thứ 1 đến 7, và trễ không quá 60 phút.
create or replace function public.push_is_due(s public.push_subs, p_now timestamptz) returns boolean
language sql stable set search_path = '' as $$
  select (l.t::date - s.last_day) between 1 and 7
     and (s.last_sent is null or s.last_sent < l.t::date)
     and (extract(hour from l.t) * 60 + extract(minute from l.t))::int - s.at_min between 0 and 59
  from (select p_now at time zone s.tz as t) l $$;

-- Lấy danh sách cần gửi và đánh dấu luôn, nên một máy không bao giờ nhận hai lần trong ngày.
create or replace function public.push_due(p_now timestamptz default now())
returns table (endpoint text, p256dh text, auth text, at_min int, lang text, streak int, note text, note_ms int, gap int)
language sql security definer set search_path = '' as $$
  update public.push_subs s set last_sent = (p_now at time zone s.tz)::date
  where public.push_is_due(s, p_now)
  returning s.endpoint, s.p256dh, s.auth, s.at_min, s.lang, s.streak, s.note, s.note_ms, ((p_now at time zone s.tz)::date - s.last_day) $$;

revoke all on function public.push_keys(text, jsonb), public.push_off(text), public.push_get(text), public.push_due(timestamptz),
  public.push_is_due(public.push_subs, timestamptz),
  public.push_save(text, text, text, int, text, text, date, int, text, int) from public, anon, authenticated;
grant execute on function public.push_keys(text, jsonb), public.push_off(text), public.push_get(text), public.push_due(timestamptz),
  public.push_save(text, text, text, int, text, text, date, int, text, int) to service_role;

-- Mỗi phút xem có máy nào đến giờ không; có thì mới gọi function.
select cron.schedule('nhac-tap', '* * * * *', $$
  select net.http_post(
    url := 'https://dvbqkwlihgrmhamjwbfd.supabase.co/functions/v1/remind',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select cron_key from public.push_conf)),
    body := '{"do":"tick"}'::jsonb)
  where exists (select 1 from public.push_subs s where public.push_is_due(s, now())) $$);
