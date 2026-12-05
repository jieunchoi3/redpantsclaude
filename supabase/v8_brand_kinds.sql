-- 브랜딩 항목을 직접 추가·삭제하고, 이미지 없이 텍스트만 저장할 수 있게 합니다.

create table if not exists cp_brand_kinds (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order int default 0,
  created_at timestamptz default now()
);

create unique index if not exists cp_brand_kinds_name_unique
  on cp_brand_kinds (name);

insert into cp_brand_kinds (name, sort_order)
values
  ('프로필', 1),
  ('바이오', 2),
  ('편집 스타일', 3),
  ('기타', 4)
on conflict (name) do nothing;

alter table cp_brand_shots add column if not exists kind_id uuid references cp_brand_kinds(id) on delete cascade;
alter table cp_brand_shots add column if not exists body text;

update cp_brand_shots as shot
set kind_id = kind.id
from cp_brand_kinds as kind
where shot.kind_id is null
  and (
    (shot.kind = 'profile' and kind.name = '프로필')
    or (shot.kind = 'bio' and kind.name = '바이오')
    or (shot.kind = 'editing' and kind.name = '편집 스타일')
    or (shot.kind = 'other' and kind.name = '기타')
  );

alter table cp_brand_shots alter column image_url drop not null;
alter table cp_brand_shots alter column kind drop not null;
alter table cp_brand_shots drop constraint if exists cp_brand_shots_kind_check;
alter table cp_brand_shots drop constraint if exists cp_brand_shots_has_content;
alter table cp_brand_shots add constraint cp_brand_shots_has_content
  check (
    (image_url is not null and length(trim(image_url)) > 0)
    or (body is not null and length(trim(body)) > 0)
  );

alter table cp_brand_kinds enable row level security;
drop policy if exists "anon all cp_brand_kinds" on cp_brand_kinds;
create policy "anon all cp_brand_kinds"
  on cp_brand_kinds for all using (true) with check (true);
