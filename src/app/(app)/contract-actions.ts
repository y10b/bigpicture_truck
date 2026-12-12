"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { pushToAdmins } from "@/lib/notify";

/**
 * 계약서에 서명합니다.
 * 본인 계약서이고 아직 서명 전일 때만 됩니다 — DB 함수가 확인합니다.
 * 어느 기기·주소에서 서명했는지 같이 남겨 증빙으로 씁니다.
 */
export async function signContract(
  id: string,
  signature: string,
): Promise<{ ok: boolean; error?: string }> {
  const me = await requireProfile();
  if (!signature?.startsWith("data:image/png;base64,") || signature.length < 200) {
    return { ok: false, error: "서명을 그려 주세요." };
  }

  const h = await headers();
  const meta = {
    ua: (h.get("user-agent") ?? "").slice(0, 300),
    ip: (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || null,
  };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sign_contract", {
    target: id,
    signature,
    meta,
  });

  if (error) return { ok: false, error: "서명을 저장하지 못했습니다. 다시 시도해 주세요." };
  if (data !== true) {
    return { ok: false, error: "이미 서명했거나 취소된 계약서입니다." };
  }

  await pushToAdmins(
    { title: "계약서 서명 완료", body: me.name, link: `/admin/contracts/${id}` },
    me.id,
  ).catch(() => {});

  revalidatePath(`/contracts/${id}`);
  revalidatePath("/home");
  revalidatePath("/me");
  return { ok: true };
}
