begin;

create or replace function public.paxi_normalize_nigerian_phone(p_phone text)
returns text
language plpgsql
immutable
set search_path=public,pg_temp
as $$
declare
  digits text := regexp_replace(coalesce(p_phone,''), '[^0-9]+', '', 'g');
begin
  if left(digits, 1)='0' and length(digits)=11 and left(digits,3) in ('070','080','081','090','091') then
    return digits;
  end if;
  if left(digits,3)='234' and length(digits)=13 and substring(digits from 4 for 2) in ('70','80','81','90','91') then
    return '0' || substring(digits from 4);
  end if;
  if length(digits)=10 and left(digits,2) in ('70','80','81','90','91') then
    return '0' || digits;
  end if;
  return null;
end;
$$;

commit;
