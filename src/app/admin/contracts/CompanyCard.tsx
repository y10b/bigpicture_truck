"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { saveCompany, type ActionState } from "../contract-actions";
import SignaturePad, { type SignaturePadHandle } from "@/components/SignaturePad";
import { Alert, Button, Card, CardHeader, Field, Input, Textarea } from "@/components/ui";
import { DEFAULT_CONTRACT_TEMPLATE, TEMPLATE_KEYS } from "@/lib/contract-template";
import type { CompanyProfile } from "@/lib/types";

/**
 * 회사(계약주) 정보와 대표 서명.
 * 한 번 등록해 두면 계약서를 보낼 때마다 이 서명이 찍힙니다.
 * 바꿔도 이미 보낸 계약서에는 영향이 없습니다(보낼 때 사본을 남깁니다).
 */
export default function CompanyCard({ company }: { company: CompanyProfile }) {
  const padRef = useRef<SignaturePadHandle>(null);
  const [redraw, setRedraw] = useState(!company.signature);
  const [showTemplate, setShowTemplate] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(saveCompany, {});

  useEffect(() => {
    if (state.ok) setRedraw(false);
  }, [state.ok]);

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="회사(계약주) 정보"
        desc="계약서에 계약주로 들어갑니다"
      />
      <form
        action={(fd) => {
          // 새로 그린 서명만 보냅니다 (안 그렸으면 기존 서명 그대로)
          const sig = redraw ? padRef.current?.toDataURL() : null;
          if (sig) fd.set("signature", sig);
          return action(fd);
        }}
        className="space-y-3 px-4 pb-4"
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="상호" required>
            <Input name="name" defaultValue={company.name} placeholder="예: 빅픽처" />
          </Field>
          <Field label="대표자" required>
            <Input name="ceo" defaultValue={company.ceo} placeholder="예: 곽풀잎" />
          </Field>
        </div>
        <Field label="사업자등록번호" optional>
          <Input name="biz_no" defaultValue={company.biz_no ?? ""} placeholder="000-00-00000" />
        </Field>
        <Field label="주소" optional>
          <Input name="address" defaultValue={company.address ?? ""} />
        </Field>
        <Field label="연락처" optional>
          <Input name="phone" defaultValue={company.phone ?? ""} />
        </Field>

        <div>
          <span className="mb-1.5 flex items-baseline gap-1 text-[13px] font-semibold text-ink-2">
            대표 서명 <span className="text-danger">*</span>
          </span>
          {redraw ? (
            <>
              <SignaturePad ref={padRef} />
              {company.signature && (
                <button
                  type="button"
                  onClick={() => setRedraw(false)}
                  className="mt-1.5 text-[12px] font-semibold text-ink-4"
                >
                  그리지 않고 기존 서명 쓰기
                </button>
              )}
            </>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-ink/10 bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={company.signature!} alt="대표 서명" className="h-14 max-w-[60%]" />
              <button
                type="button"
                onClick={() => setRedraw(true)}
                className="ml-auto rounded-lg border border-ink/12 px-2.5 py-1.5 text-[12px] font-bold text-ink-3"
              >
                다시 그리기
              </button>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-ink/10">
          <button
            type="button"
            onClick={() => setShowTemplate((v) => !v)}
            className="flex w-full items-center justify-between px-3.5 py-2.5 text-[13px] font-bold text-ink-2"
          >
            계약서 기본 문안
            <span className="text-ink-4">{showTemplate ? "접기" : "펼치기"}</span>
          </button>
          {showTemplate && (
            <div className="space-y-2 border-t border-ink/8 px-3.5 py-3">
              <p className="text-[12px] leading-relaxed text-ink-4">
                새 계약서를 만들 때 이 문안이 먼저 채워집니다.{" "}
                {TEMPLATE_KEYS.map((k) => `{{${k}}}`).join(" ")} 자리는 계약자 정보로
                바뀝니다. <b>초안이니 회사 조건에 맞게 고쳐 쓰세요.</b>
              </p>
              <Textarea
                name="contract_template"
                rows={16}
                defaultValue={company.contract_template ?? DEFAULT_CONTRACT_TEMPLATE}
                className="text-[13px] leading-relaxed"
              />
            </div>
          )}
        </div>

        {state.error && <Alert>{state.error}</Alert>}
        {state.ok && (
          <p className="text-[13px] font-semibold text-brand-600">저장했습니다.</p>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "저장 중…" : "회사 정보 저장"}
        </Button>
      </form>
    </Card>
  );
}
