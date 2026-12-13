-- rpad() truncates long names to 2 characters; keep the full name instead.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
begin
  if char_length(v_name) < 2 then
    v_name := split_part(new.email, '@', 1);
  end if;
  if char_length(v_name) < 2 then
    v_name := v_name || '_';
  end if;
  insert into public.profiles (id, full_name, email)
  values (new.id, left(v_name, 60), lower(new.email));
  return new;
end;
$$;
