import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { prettyDateTime } from "@/lib/format";
import type { Contract } from "@/lib/types";
import ContractDocument from "@/components/ContractDocument";
import PrintButton from "@/components/PrintButton";
import { Card } from "@/components/ui";
import StatusBadge from "../StatusBadge";
import VoidButton from "./VoidButton";

export const metadata = { title: "계약서 · BIG PICTURE" };

export default async function AdminContractPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("contracts").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const contract = data as Contract;

  return (
    <div className="space-y-4 rise">
      <div className="flex items-center justify-between print:hidden">
        <Link href="/admin/contracts" className="text-[13px] font-semibold text-ink-4">
          ← 계약서
        </Link>
        <div className="flex items-center gap-2">
          <StatusBadge status={contract.status} />
          <PrintButton />
        </div>
      </div>

      {contract.status === "void" && (
        <Card className="px-4 py-3 print:hidden">
          <p className="text-[13px] font-bold text-ink-2">취소된 계약서입니다</p>
          <p className="mt-0.5 text-[12px] text-ink-4">
            {contract.voided_at && prettyDateTime(contract.voided_at)}
            {contract.void_reason && ` · ${contract.void_reason}`}
          </p>
        </Card>
      )}

      {contract.status === "sent" && (
        <Card className="border-accent/40 bg-accent-soft px-4 py-3 print:hidden">
          <p className="text-[13px] font-bold text-accent-deep">
            {contract.worker.name}님 서명을 기다리고 있습니다
          </p>
          <p className="mt-0.5 text-[12px] text-accent-deep/80">
            앱 알림으로 보냈습니다. 앱 정산입력 화면 맨 위에도 안내가 뜹니다.
          </p>
        </Card>
      )}

      <ContractDocument contract={contract} />

      {contract.status !== "void" && (
        <div className="print:hidden">
          <VoidButton id={contract.id} signed={contract.status === "signed"} />
        </div>
      )}
    </div>
  );
}
