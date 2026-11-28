-- TenFC 포인트 / 스토어 (베타) — Supabase SQL Editor에서 1회 실행
-- 기존 테이블은 건드리지 않고 새 테이블 3개만 만듭니다.

create table if not exists point_ledger (
  id bigint generated always as identity primary key,
  member_name text not null,
  points int not null,            -- 적립은 +, 사용은 -
  reason text,
  ref_key text not null,          -- 중복 적립 방지용 (예: vote:12, attend:2026-11-29, order:5)
  created_at timestamptz not null default now(),
  unique (member_name, ref_key)
);
create index if not exists point_ledger_member_idx on point_ledger (member_name);

create table if not exists store_items (
  id bigint generated always as identity primary key,
  name text not null,
  emoji text default '🎁',
  description text,
  price int not null,
  active boolean not null default true,
  sort_order int not null default 0
);

create table if not exists store_orders (
  id bigint generated always as identity primary key,
  member_name text not null,
  item_id bigint,
  item_name text not null,
  price int not null,
  note text,
  status text not null default 'requested',   -- requested / delivered / cancelled
  created_at timestamptz not null default now()
);

-- 베타용 정책: 기존 사이트처럼 anon 키로 읽기/쓰기 허용 (정식 오픈 전 RPC 방식으로 강화 권장)
alter table point_ledger enable row level security;
alter table store_items  enable row level security;
alter table store_orders enable row level security;
drop policy if exists beta_all on point_ledger;
drop policy if exists beta_all on store_items;
drop policy if exists beta_all on store_orders;
create policy beta_all on point_ledger for all using (true) with check (true);
create policy beta_all on store_items  for all using (true) with check (true);
create policy beta_all on store_orders for all using (true) with check (true);

insert into store_items (name, emoji, description, price, sort_order)
select '양면 조끼', '🦺', 'TenFC 양면조끼', 600, 1
where not exists (select 1 from store_items where name = '양면 조끼');
insert into store_items (name, emoji, description, price, sort_order)
select '풋살 전용 양말', '🧦', '넌슬립 풋살 양말', 500, 2
where not exists (select 1 from store_items where name = '풋살 전용 양말');

-- 테스트 데이터 초기화가 필요할 때:
-- truncate point_ledger, store_orders restart identity;

-- ===== [이미 테이블을 만든 경우] 점수 체계 변경(10배, 정수) 반영 — 아래를 1회 실행 =====
update store_items set price = 600 where name = '양면 조끼';
update store_items set price = 500 where name = '풋살 전용 양말';

-- 방법 A (권장·간단): 테스트 데이터 초기화
truncate point_ledger, store_orders restart identity;
alter table point_ledger alter column points type int using round(points)::int;

-- 방법 B: 기존 테스트 기록을 새 점수로 환산해서 유지하려면 A 대신 아래를 실행
-- update point_ledger set points = 1  where ref_key like 'vote:%';
-- update point_ledger set points = 10 where ref_key like 'attend:%';
-- update point_ledger set points = 5  where ref_key like 'rating:%';
-- update point_ledger set points = 2  where ref_key like 'poll:%';
-- update point_ledger set points = points * 10 where ref_key like 'order:%' or ref_key like 'refund:%';
-- update store_orders set price = price * 10;
-- alter table point_ledger alter column points type int using round(points)::int;
