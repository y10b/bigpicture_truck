-- ───────────────────────────────────────────────
-- 프리랜서(업무위탁) 계약서 (2026-12)
--
--   회사(계약주)  — 관리자가 회사 정보와 대표 서명을 한 번 등록합니다
--   계약자(기사)  — 앱에서 계약서를 읽고 화면에 직접 서명합니다
--
-- 계약서는 서명한 뒤 내용이 바뀌면 안 되는 문서입니다.
-- 그래서 보내는 순간의 본문·회사 정보·회사 서명·계약자 정보를 계약서 행에
-- 그대로 박제합니다. 나중에 기본 문안이나 회사 서명을 바꿔도
-- 이미 보낸 계약서는 그대로입니다. 본문 지문(SHA-256)도 같이 남깁니다.
-- ───────────────────────────────────────────────

-- 회사(계약주) 정보 — 한 줄짜리
create table if not exists public.company_profile (
  id                   integer primary key default 1 check (id = 1),
  name                 text not null default '',   -- 상호
  ceo                  text not null default '',   -- 대표자
  biz_no               text,                       -- 사업자등록번호
  address              text,
  phone                text,
  signature            text,                       -- 대표 서명 (PNG data URL)
  signature_updated_at timestamptz,
  contract_template    text,                       -- 계약서 기본 문안
  updated_at           timestamptz not null default now()
);

insert into public.company_profile (id) values (1) on conflict (id) do nothing;

alter table public.company_profile enable row level security;

-- 회사 서명 원본은 관리자만 봅니다. 기사분은 계약서에 박제된 사본만 봅니다.
drop policy if exists company_profile_admin on public.company_profile;
create policy company_profile_admin on public.company_profile for all
  using (public.is_admin()) with check (public.is_admin());

-- 계약서 ------------------------------------------------------
create table if not exists public.contracts (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles(id) on delete cascade,
  title             text not null,
  body              text not null,
  body_hash         text not null,          -- 보낸 시점 본문의 SHA-256
  start_date        date,
  end_date          date,

  company           jsonb not null,         -- 보낸 시점 회사 정보
  company_signature text not null,          -- 보낸 시점 대표 서명
  company_signed_at timestamptz not null default now(),

  worker            jsonb not null,         -- 보낸 시점 계약자 정보
  worker_signature  text,
  worker_signed_at  timestamptz,
  worker_sign_meta  jsonb,                  -- 서명한 기기·주소 (증빙용)

  status            text not null default 'sent'
                    check (status in ('sent', 'signed', 'void')),
  void_reason       text,
  voided_at         timestamptz,

  created_by        uuid references public.profiles(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists contracts_user_idx
  on public.contracts (user_id, created_at desc);

alter table public.contracts enable row level security;

drop policy if exists contracts_admin on public.contracts;
create policy contracts_admin on public.contracts for all
  using (public.is_admin()) with check (public.is_admin());

-- 기사분은 본인 계약서를 읽기만 합니다. 서명은 아래 함수로만 합니다.
drop policy if exists contracts_own_select on public.contracts;
create policy contracts_own_select on public.contracts for select
  using (user_id = auth.uid());

/**
 * 보낸 계약서는 내용을 못 바꿉니다 (관리자도).
 * 고칠 일이 생기면 취소하고 새로 보내야 합니다 — 그래야 서명한 내용과
 * 보관된 내용이 어긋나는 일이 없습니다.
 */
create or replace function public.contracts_freeze()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.title             is distinct from old.title
     or new.body           is distinct from old.body
     or new.body_hash      is distinct from old.body_hash
     or new.start_date     is distinct from old.start_date
     or new.end_date       is distinct from old.end_date
     or new.company        is distinct from old.company
     or new.company_signature is distinct from old.company_signature
     or new.worker         is distinct from old.worker
     or new.user_id        is distinct from old.user_id then
    raise exception '보낸 계약서는 내용을 고칠 수 없습니다. 취소하고 새로 보내 주세요.'
      using errcode = 'check_violation';
  end if;

  if old.status = 'signed' then
    if new.worker_signature is distinct from old.worker_signature
       or new.worker_signed_at is distinct from old.worker_signed_at then
      raise exception '서명은 바꿀 수 없습니다.' using errcode = 'check_violation';
    end if;
    if new.status not in ('signed', 'void') then
      raise exception '서명한 계약서는 취소만 할 수 있습니다.' using errcode = 'check_violation';
    end if;
  end if;

  if old.status = 'void' and new.status <> 'void' then
    raise exception '취소한 계약서는 되살릴 수 없습니다.' using errcode = 'check_violation';
  end if;

  new.updated_at := now();
  return new;
end $$;

drop trigger if exists contracts_freeze on public.contracts;
create trigger contracts_freeze
  before update on public.contracts
  for each row execute function public.contracts_freeze();

/**
 * 계약자 서명. 본인 계약서이고 아직 서명 전일 때만 됩니다.
 * 성공하면 true.
 */
create or replace function public.sign_contract(
  target uuid, signature text, meta jsonb
)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
declare done boolean;
begin
  if auth.uid() is null then return false; end if;
  if signature is null
     or signature not like 'data:image/png;base64,%'
     or length(signature) < 200
     or length(signature) > 400000 then
    raise exception '서명이 올바르지 않습니다.' using errcode = 'check_violation';
  end if;

  update public.contracts
     set worker_signature = signature,
         worker_signed_at = now(),
         worker_sign_meta = meta,
         status           = 'signed'
   where id = target
     and user_id = auth.uid()
     and status = 'sent'
  returning true into done;

  return coalesce(done, false);
end $$;

grant execute on function public.sign_contract(uuid, text, jsonb) to authenticated;

notify pgrst, 'reload schema';
