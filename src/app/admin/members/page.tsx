import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { startOfMonth, todayKST } from "@/lib/format";
import { settleFromUserTotals } from "@/lib/settlement";
import type { Profile, UserTotals } from "@/lib/types";
import { Card, Empty } from "@/components/ui";
import MemberCreateForm from "./MemberCreateForm";
import MembersView from "./MembersView";

export const metadata = { title: "직원 관리 · BIG PICTURE" };

export default async function MembersPage() {
  const me = await requireAdmin();
  const today = todayKST();

  const supabase = await createClient();
  const [{ data: profileData }, { data: totalsData }, { count: waitingCount }] = await Promise.all([
      supabase
        .from("profiles")
        .select("*")
        .order("active", { ascending: false })
        .order("name", { ascending: true }),
      // 이번 달 실적은 DB에서 직원별로 합쳐 받습니다 (1000행 제한 회피)
      supabase.rpc("admin_totals_by_user", {
        from_date: startOfMonth(today),
        to_date: today,
      }),
      // 서명 기다리는 계약서 수
      supabase
        .from("contracts")
        .select("id", { count: "exact", head: true })
        .eq("status", "sent"),
  ]);
  const waitingContracts = waitingCount ?? 0;

  const profiles = (profileData ?? []) as Profile[];
  const stats = new Map(
    ((totalsData ?? []) as UserTotals[]).map((r) => [
      r.user_id,
      settleFromUserTotals(r),
    ]),
  );

  return (
    <div className="space-y-4 rise">
      <div className="flex items-baseline justify-between">
        <h1 className="text-[20px] font-extrabold tracking-tight">직원 관리</h1>
        <span className="text-[13px] font-semibold text-ink-4">
          총 <span className="tnum">{profiles.length}</span>명
        </span>
      </div>

      <Link href="/admin/contracts">
        <Card className="flex items-center gap-3 px-4 py-3.5 transition-colors active:bg-paper-2">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink text-[17px]">
            📄
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-extrabold">프리랜서 계약서</p>
            <p className="mt-0.5 text-[12px] text-ink-4">
              {waitingContracts > 0
                ? `서명 기다리는 계약서 ${waitingContracts}건`
                : "계약서 보내기 · 대표 서명 등록"}
            </p>
          </div>
          <span aria-hidden className="shrink-0 text-ink-4">›</span>
        </Card>
      </Link>

      <MemberCreateForm />

      {profiles.length === 0 ? (
        <Card>
          <Empty icon="👷" title="등록된 직원이 없습니다" desc="위 버튼으로 계정을 만들어 주세요." />
        </Card>
      ) : (
        <MembersView
          profiles={profiles}
          stats={Object.fromEntries(stats)}
          meId={me.id}
        />
      )}

      <p className="px-1 pt-1 text-[12px] leading-relaxed text-ink-4">
        직원은 <b>휴대폰번호</b>와 비밀번호로 로그인합니다. 비밀번호를 잊으면 여기서
        새로 정해 주세요.
      </p>
    </div>
  );
}
