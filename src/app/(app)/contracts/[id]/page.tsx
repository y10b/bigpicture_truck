import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Contract } from "@/lib/types";
import ContractDocument from "@/components/ContractDocument";
import PrintButton from "@/components/PrintButton";
import { Card } from "@/components/ui";
import SignForm from "./SignForm";

export const metadata = { title: "계약서 · BIG PICTURE" };

export default async function MyContractPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireProfile();
  const { id } = await params;
  const supabase = await createClient();
  // RLS 로 본인 것만 읽힙니다
  const { data } = await supabase.from("contracts").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const contract = data as Contract;

  return (
    <div className="space-y-4 rise">
      <div className="flex items-center justify-between print:hidden">
        <Link href="/me" className="text-[13px] font-semibold text-ink-4">
          ← 내 정보
        </Link>
        <PrintButton />
      </div>

      {contract.status === "sent" && (
        <Card className="border-brand-200 bg-brand-50/60 px-4 py-3 print:hidden">
          <p className="text-[14px] font-extrabold text-brand-700">
            계약서를 끝까지 읽어 보시고 맨 아래에서 서명해 주세요
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-3">
            궁금한 점이 있으면 서명하기 전에 관리자에게 물어보세요. 서명한 뒤에는
            고칠 수 없습니다.
          </p>
        </Card>
      )}

      {contract.status === "void" && (
        <Card className="px-4 py-3 print:hidden">
          <p className="text-[13px] font-bold text-ink-2">취소된 계약서입니다</p>
          {contract.void_reason && (
            <p className="mt-0.5 text-[12px] text-ink-4">{contract.void_reason}</p>
          )}
        </Card>
      )}

      <ContractDocument contract={contract} />

      {contract.status === "sent" && (
        <div className="print:hidden">
          <SignForm id={contract.id} name={contract.worker.name} />
        </div>
      )}
    </div>
  );
}
