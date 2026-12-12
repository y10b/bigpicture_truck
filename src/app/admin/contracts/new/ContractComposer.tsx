"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { sendContract, type ActionState } from "../../contract-actions";
import { Alert, Button, Card, Field, Input, Textarea } from "@/components/ui";
import { DEFAULT_CONTRACT_TITLE, fillTemplate } from "@/lib/contract-template";
import { addDays, prettyPhone } from "@/lib/format";
import type { CompanyProfile, Profile } from "@/lib/types";

type Person = Pick<
  Profile,
  "id" | "name" | "phone" | "vehicle_no" | "vehicle_type" | "bank_account"
>;

function longDate(d: string) {
  if (!d) return "";
  const [y, m, day] = d.split("-").map(Number);
  return `${y}년 ${m}월 ${day}일`;
}

/**
 * 계약서 쓰기.
 * 계약자를 고르면 기본 문안의 {{…}} 자리가 그 사람 정보로 채워집니다.
 * 본문은 보내기 전까지 자유롭게 고칠 수 있고, 보낸 뒤에는 못 고칩니다.
 */
export default function ContractComposer({
  company,
  template,
  people,
  initialUser,
  today,
}: {
  company: CompanyProfile;
  template: string;
  people: Person[];
  initialUser: string;
  today: string;
}) {
  const router = useRouter();
  const [userId, setUserId] = useState(initialUser);
  const [start, setStart] = useState(today);
  // 기본 1년 — 문안에 자동 연장 조항이 있습니다
  const [end, setEnd] = useState(addDays(addDays(today, 365), -1));
  const [title, setTitle] = useState(DEFAULT_CONTRACT_TITLE);
  // 앱에 없는 계약자 정보 — 여기 적으면 본문에 들어갑니다
  const [birth, setBirth] = useState("");
  const [addr, setAddr] = useState("");
  const [touched, setTouched] = useState(false);
  const [body, setBody] = useState("");
  const [state, action, pending] = useActionState<ActionState, FormData>(sendContract, {});

  const person = people.find((p) => p.id === userId);

  const filled = useMemo(
    () =>
      fillTemplate(template, {
        회사명: company.name,
        대표자: company.ceo,
        사업자등록번호: company.biz_no,
        계약자: person?.name,
        // 생년월일·주소는 앱에 없는 정보라 빈칸으로 두고 관리자가 채웁니다
        생년월일: birth,
        계약자주소: addr,
        연락처: person ? prettyPhone(person.phone) : "",
        차량번호: [person?.vehicle_no, person?.vehicle_type].filter(Boolean).join(" "),
        계좌: person?.bank_account,
        시작일: longDate(start),
        종료일: longDate(end),
      }),
    [template, company, person, start, end, birth, addr],
  );

  // 손대기 전에는 계약자·기간을 바꿀 때마다 본문을 다시 채웁니다
  useEffect(() => {
    if (!touched) setBody(filled);
  }, [filled, touched]);

  useEffect(() => {
    if (state.ok && state.id) router.push(`/admin/contracts/${state.id}`);
  }, [state, router]);

  const blanks = (body.match(/_{6,}/g) ?? []).length;

  return (
    <div className="space-y-4 rise">
      <div className="flex items-center justify-between">
        <h1 className="text-[20px] font-extrabold tracking-tight">새 계약서</h1>
        <Link href="/admin/contracts" className="text-[13px] font-semibold text-ink-4">
          ← 계약서
        </Link>
      </div>

      <form action={action} className="space-y-4">
        <Card className="space-y-3 p-4">
          <Field label="계약자" required>
            <select
              name="user_id"
              value={userId}
              onChange={(e) => {
                setUserId(e.target.value);
                setBirth("");
                setAddr("");
              }}
              className="h-12 w-full rounded-xl border border-ink/12 bg-card px-3.5 text-[15px] font-semibold"
            >
              <option value="">고르세요</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {prettyPhone(p.phone)}
                </option>
              ))}
            </select>
          </Field>

          {person && (!person.vehicle_no || !person.bank_account) && (
            <p className="text-[12px] leading-relaxed text-accent-deep">
              {person.name}님은 {!person.vehicle_no && "차량번호"}
              {!person.vehicle_no && !person.bank_account && "·"}
              {!person.bank_account && "계좌"}가 비어 있습니다. 직원 정보에서 먼저
              채우시거나 본문에 직접 적어 주세요.
            </p>
          )}

          {template.includes("{{생년월일}}") && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="계약자 생년월일">
                <Input
                  value={birth}
                  onChange={(e) => setBirth(e.target.value)}
                  placeholder="예: 1985년 3월 2일"
                />
              </Field>
              <Field label="계약자 주소">
                <Input
                  value={addr}
                  onChange={(e) => setAddr(e.target.value)}
                  placeholder="예: 서울 성북구 …"
                />
              </Field>
            </div>
          )}

          <Field label="제목" required>
            <Input name="title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="시작일">
              <Input type="date" name="start_date" value={start} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Field label="종료일">
              <Input type="date" name="end_date" value={end} onChange={(e) => setEnd(e.target.value)} />
            </Field>
          </div>
        </Card>

        <Card className="space-y-2 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] font-semibold text-ink-2">본문</span>
            {touched && (
              <button
                type="button"
                onClick={() => {
                  setTouched(false);
                  setBody(filled);
                }}
                className="text-[12px] font-semibold text-ink-4"
              >
                기본 문안으로 되돌리기
              </button>
            )}
          </div>
          <Textarea
            name="body"
            rows={22}
            value={body}
            onChange={(e) => {
              setTouched(true);
              setBody(e.target.value);
            }}
            className="text-[13px] leading-relaxed"
          />
          {blanks > 0 && (
            <p className="text-[12px] font-semibold text-danger">
              비어 있는 칸(________)이 {blanks}곳 있습니다. 채워야 보낼 수 있습니다.
            </p>
          )}
        </Card>

        <Card className="border-accent/40 bg-accent-soft px-4 py-3">
          <p className="text-[13px] leading-relaxed text-accent-deep">
            <b>보낸 뒤에는 본문을 고칠 수 없습니다.</b> 고칠 일이 생기면 취소하고 새로
            보내야 합니다. 대표 서명({company.ceo})이 같이 찍혀 나갑니다.
          </p>
        </Card>

        {state.error && <Alert>{state.error}</Alert>}

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={pending || !userId || blanks > 0}
        >
          {pending ? "보내는 중…" : person ? `${person.name}님께 보내기` : "계약자를 골라 주세요"}
        </Button>
      </form>
    </div>
  );
}
