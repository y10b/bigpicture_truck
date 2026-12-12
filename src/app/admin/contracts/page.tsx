import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { prettyDate } from "@/lib/format";
import type { CompanyProfile, Contract } from "@/lib/types";
import { Button, Card, CardHeader, Empty } from "@/components/ui";
import CompanyCard from "./CompanyCard";
import StatusBadge from "./StatusBadge";

export const metadata = { title: "계약서 · BIG PICTURE" };

export default async function ContractsPage() {
  await requireAdmin();
  const supabase = await createClient();

  const [{ data: companyData }, { data: contractData }] = await Promise.all([
    supabase.from("company_profile").select("*").eq("id", 1).single(),
    supabase
      .from("contracts")
      .select("id, user_id, title, status, worker, created_at, worker_signed_at, start_date, end_date")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const company = (companyData ?? {
    name: "", ceo: "", biz_no: null, address: null, phone: null,
    signature: null, signature_updated_at: null, contract_template: null,
  }) as CompanyProfile;
  const contracts = (contractData ?? []) as Pick<
    Contract,
    "id" | "user_id" | "title" | "status" | "worker" | "created_at" | "worker_signed_at" | "start_date" | "end_date"
  >[];

  const ready = Boolean(company.name && company.ceo && company.signature);
  const waiting = contracts.filter((c) => c.status === "sent").length;

  return (
    <div className="space-y-4 rise">
      <div className="flex items-center justify-between">
        <h1 className="text-[20px] font-extrabold tracking-tight">계약서</h1>
        <Link href="/admin/members" className="text-[13px] font-semibold text-ink-4">
          ← 직원 관리
        </Link>
      </div>

      {ready ? (
        <Link href="/admin/contracts/new">
          <Button size="lg" className="w-full">+ 새 계약서 보내기</Button>
        </Link>
      ) : (
        <Card className="border-accent/40 bg-accent-soft px-4 py-3">
          <p className="text-[13px] leading-relaxed font-bold text-accent-deep">
            계약서를 보내려면 아래에서 회사 정보와 대표 서명을 먼저 등록해 주세요.
          </p>
        </Card>
      )}

      <Card className="overflow-hidden">
        <CardHeader
          title="보낸 계약서"
          desc={waiting > 0 ? `서명 기다리는 중 ${waiting}건` : "최근 것부터 보여줍니다"}
        />
        {contracts.length === 0 ? (
          <Empty icon="📄" title="아직 보낸 계약서가 없습니다" />
        ) : (
          <ul className="divide-y divide-ink/6">
            {contracts.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/admin/contracts/${c.id}`}
                  className="flex items-center gap-3 px-4 py-3 transition-colors active:bg-paper-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[14px] font-extrabold">{c.worker?.name}</span>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-ink-4">
                      {c.title}
                      {c.start_date && ` · ${prettyDate(c.start_date)}부터`}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-ink-4">
                    {prettyDate(c.created_at.slice(0, 10))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <CompanyCard company={company} />
    </div>
  );
}
