import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayKST } from "@/lib/format";
import { DEFAULT_CONTRACT_TEMPLATE } from "@/lib/contract-template";
import type { CompanyProfile, Profile } from "@/lib/types";
import ContractComposer from "./ContractComposer";

export const metadata = { title: "새 계약서 · BIG PICTURE" };

export default async function NewContractPage({
  searchParams,
}: {
  searchParams: Promise<{ user?: string }>;
}) {
  await requireAdmin();
  const { user } = await searchParams;
  const supabase = await createClient();

  const [{ data: companyData }, { data: peopleData }] = await Promise.all([
    supabase.from("company_profile").select("*").eq("id", 1).single(),
    supabase
      .from("profiles")
      .select("id, name, phone, vehicle_no, vehicle_type, bank_account, active")
      .eq("active", true)
      .order("name"),
  ]);

  const company = companyData as CompanyProfile | null;
  // 회사 정보·서명이 없으면 보낼 수 없으니 설정 화면으로 돌려보냅니다
  if (!company?.name || !company?.ceo || !company?.signature) {
    redirect("/admin/contracts");
  }

  return (
    <ContractComposer
      company={company}
      template={company.contract_template || DEFAULT_CONTRACT_TEMPLATE}
      people={(peopleData ?? []) as Pick<
        Profile,
        "id" | "name" | "phone" | "vehicle_no" | "vehicle_type" | "bank_account"
      >[]}
      initialUser={user ?? ""}
      today={todayKST()}
    />
  );
}
