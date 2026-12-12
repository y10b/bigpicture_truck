"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { signContract } from "../../contract-actions";
import SignaturePad, { type SignaturePadHandle } from "@/components/SignaturePad";
import { Alert, Button, Card } from "@/components/ui";

/** 계약자 서명 — 내용을 읽었다는 확인과 서명이 둘 다 있어야 보냅니다 */
export default function SignForm({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const padRef = useRef<SignaturePadHandle>(null);
  const [agreed, setAgreed] = useState(false);
  const [hasInk, setHasInk] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <Card className="space-y-3 p-4">
      <p className="text-[15px] font-extrabold">{name}님 서명</p>

      <label className="flex items-start gap-2.5">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-brand-500)]"
        />
        <span className="text-[13px] leading-relaxed">
          위 계약서 내용을 모두 읽었고, 이에 동의하여 서명합니다.
        </span>
      </label>

      <SignaturePad ref={padRef} onChange={setHasInk} />

      {error && <Alert>{error}</Alert>}

      <Button
        size="lg"
        className="w-full"
        disabled={!agreed || !hasInk || pending}
        onClick={() => {
          const sig = padRef.current?.toDataURL();
          if (!sig) return setError("서명을 그려 주세요.");
          setError(undefined);
          startTransition(async () => {
            const res = await signContract(id, sig);
            if (!res.ok) setError(res.error);
            else router.refresh();
          });
        }}
      >
        {pending
          ? "저장 중…"
          : !agreed
            ? "내용 확인에 체크해 주세요"
            : !hasInk
              ? "서명을 그려 주세요"
              : "서명하고 계약하기"}
      </Button>
    </Card>
  );
}
