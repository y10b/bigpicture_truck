"use client";

import { useState, useTransition } from "react";
import { voidContract } from "../../contract-actions";
import { Alert, Button, Input } from "@/components/ui";

/** 계약서 취소. 내용을 고쳐야 할 때도 취소하고 새로 보냅니다. */
export default function VoidButton({ id, signed }: { id: string; signed: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full rounded-xl py-2.5 text-[13px] font-semibold text-ink-4 active:bg-ink/5"
      >
        {signed ? "계약 해지로 표시" : "이 계약서 취소"}
      </button>
    );
  }

  return (
    <div className="space-y-2 rounded-2xl border border-danger/30 bg-danger-soft/40 p-4">
      <p className="text-[13px] font-bold text-danger">
        {signed
          ? "서명까지 끝난 계약서입니다. 해지로 표시하면 되돌릴 수 없습니다."
          : "취소하면 되돌릴 수 없습니다. 내용을 고치려면 취소 뒤 새로 보내 주세요."}
      </p>
      <Input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="사유 (선택) — 예: 기간 잘못 적음"
        maxLength={100}
      />
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(false)}>
          그만두기
        </Button>
        <Button
          type="button"
          className="flex-1 bg-danger"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const res = await voidContract(id, reason);
              if (res.error) setError(res.error);
              else setOpen(false);
            })
          }
        >
          {pending ? "처리 중…" : signed ? "해지로 표시" : "취소하기"}
        </Button>
      </div>
    </div>
  );
}
