-- TV photos live in the database (no Google Drive). Same safety model as nest.rows:
-- the table is not exposed, and only these token-checked functions can read or change it.
create table nest.photos (
  id text primary key check (id ~ '^[a-z0-9]{6,40}$'),
  added timestamptz not null default now(),
  added_by text not null default '',
  w int not null default 0,
  h int not null default 0,
  src text not null default '',            -- Drive file id when it was brought over from the old folder
  img bytea not null check (octet_length(img) <= 2000000),
  thumb bytea not null check (octet_length(thumb) <= 200000)
);
alter table nest.photos enable row level security;
revoke all on nest.photos from anon, authenticated;

create function public.nest_photo_list(p_token text) returns jsonb
language plpgsql security definer set search_path to '' as $$
begin
  perform nest.check_token(p_token);
  return coalesce((select jsonb_agg(jsonb_build_object('id',id,'added',added,'by',added_by,'w',w,'h',h,'src',src) order by added)
    from nest.photos), '[]'::jsonb);
end $$;

create function public.nest_photo_get(p_token text, p_id text, p_thumb boolean default false) returns text
language plpgsql security definer set search_path to '' as $$
begin
  perform nest.check_token(p_token);
  return (select encode(case when p_thumb then thumb else img end, 'base64') from nest.photos where id = p_id);
end $$;

create function public.nest_photo_add(p_token text, p_id text, p_img text, p_thumb text, p_w int, p_h int, p_by text, p_src text default '') returns jsonb
language plpgsql security definer set search_path to '' as $$
begin
  perform nest.check_token(p_token);
  if p_src <> '' and exists (select 1 from nest.photos where src = p_src) then
    return jsonb_build_object('id', (select id from nest.photos where src = p_src limit 1), 'dup', true);
  end if;
  if (select count(*) from nest.photos) >= 500 then
    raise exception 'photo limit reached' using errcode = '54000';
  end if;
  insert into nest.photos (id, added_by, w, h, src, img, thumb)
  values (p_id, coalesce(p_by,''), coalesce(p_w,0), coalesce(p_h,0), coalesce(p_src,''), decode(p_img,'base64'), decode(p_thumb,'base64'));
  return jsonb_build_object('id', p_id);
end $$;

create function public.nest_photo_del(p_token text, p_id text) returns jsonb
language plpgsql security definer set search_path to '' as $$
begin
  perform nest.check_token(p_token);
  delete from nest.photos where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.nest_photo_list(text) from public;
revoke all on function public.nest_photo_get(text, text, boolean) from public;
revoke all on function public.nest_photo_add(text, text, text, text, int, int, text, text) from public;
revoke all on function public.nest_photo_del(text, text) from public;
grant execute on function public.nest_photo_list(text) to anon, service_role;
grant execute on function public.nest_photo_get(text, text, boolean) to anon, service_role;
grant execute on function public.nest_photo_add(text, text, text, text, int, int, text, text) to anon, service_role;
grant execute on function public.nest_photo_del(text, text) to anon, service_role;
