"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { pushToUsers } from "@/lib/notify";
import { prettyPhone } from "@/lib/format";

export type ActionState = { ok?: boolean; error?: string; id?: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 서명 그림이 맞는지 — 빈 그림이나 엉뚱한 값이 들어오지 않게 */
function validSignature(v: string) {
  return v.startsWith("data:image/png;base64,") && v.length > 200 && v.length < 400_000;
}

/** 회사 정보 · 대표 서명 · 기본 문안 저장 */
export async function saveCompany(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const text = (k: string) => String(formData.get(k) ?? "").trim();

  const name = text("name");
  const ceo = text("ceo");
  if (!name) return { error: "상호를 입력해 주세요." };
  if (!ceo) return { error: "대표자 이름을 입력해 주세요." };

  const patch: Record<string, unknown> = {
    name,
    ceo,
    biz_no: text("biz_no") || null,
    address: text("address") || null,
    phone: text("phone") || null,
    updated_at: new Date().toISOString(),
  };

  // 서명은 새로 그렸을 때만 바꿉니다 (안 그리면 기존 서명 유지)
  const signature = text("signature");
  if (signature) {
    if (!validSignature(signature)) return { error: "서명을 다시 그려 주세요." };
    patch.signature = signature;
    patch.signature_updated_at = new Date().toISOString();
  }

  if (formData.has("contract_template")) {
    patch.contract_template = text("contract_template") || null;
  }

  const supabase = await createClient();
  const { error } = await supabase.from("company_profile").update(patch).eq("id", 1);
  if (error) return { error: "저장에 실패했습니다." };

  revalidatePath("/admin/contracts");
  return { ok: true };
}

/**
 * 계약서 보내기.
 * 보내는 순간의 본문·회사 정보·대표 서명·계약자 정보를 그대로 박제합니다.
 */
export async function sendContract(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const me = await requireAdmin();
  const text = (k: string) => String(formData.get(k) ?? "").trim();

  const userId = text("user_id");
  const title = text("title");
  const body = String(formData.get("body") ?? "").replace(/\r\n/g, "\n").trim();
  const start = text("start_date");
  const end = text("end_date");

  if (!userId) return { error: "계약자를 골라 주세요." };
  if (!title) return { error: "제목을 입력해 주세요." };
  if (body.length < 50) return { error: "계약서 본문을 확인해 주세요." };
  if (start && !DATE_RE.test(start)) return { error: "시작일이 올바르지 않습니다." };
  if (end && !DATE_RE.test(end)) return { error: "종료일이 올바르지 않습니다." };
  if (start && end && end < start) return { error: "종료일이 시작일보다 빠릅니다." };
  if (/_{6,}/.test(body)) {
    return { error: "본문에 비어 있는 칸(________)이 있습니다. 채운 뒤 보내 주세요." };
  }

  const supabase = await createClient();
  const [{ data: company }, { data: worker }] = await Promise.all([
    supabase.from("company_profile").select("*").eq("id", 1).single(),
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
  ]);

  if (!company?.name || !company?.ceo) {
    return { error: "회사 정보(상호·대표자)를 먼저 등록해 주세요." };
  }
  if (!company.signature) return { error: "대표 서명을 먼저 등록해 주세요." };
  if (!worker) return { error: "계약자를 찾을 수 없습니다." };

  const { data: row, error } = await supabase
    .from("contracts")
    .insert({
      user_id: userId,
      title,
      body,
      body_hash: createHash("sha256").update(body, "utf8").digest("hex"),
      start_date: start || null,
      end_date: end || null,
      company: {
        name: company.name,
        ceo: company.ceo,
        biz_no: company.biz_no,
        address: company.address,
        phone: company.phone,
      },
      company_signature: company.signature,
      worker: {
        name: worker.name,
        phone: prettyPhone(worker.phone),
        vehicle_no: worker.vehicle_no,
        vehicle_type: worker.vehicle_type,
        bank_account: worker.bank_account,
      },
      created_by: me.id,
    })
    .select("id")
    .single();

  if (error || !row) return { error: "보내지 못했습니다. 다시 시도해 주세요." };

  await pushToUsers([userId], {
    title: "계약서가 도착했습니다",
    body: `${title} — 읽어 보시고 서명해 주세요`,
    link: `/contracts/${row.id}`,
  }).catch(() => {});

  revalidatePath("/admin/contracts");
  return { ok: true, id: row.id };
}

/** 계약서 취소 — 내용을 고쳐야 할 때도 취소하고 새로 보냅니다 */
export async function voidContract(id: string, reason: string): Promise<ActionState> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase
    .from("contracts")
    .update({
      status: "void",
      void_reason: reason.trim() || null,
      voided_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) return { error: "취소하지 못했습니다." };
  revalidatePath("/admin/contracts");
  revalidatePath(`/admin/contracts/${id}`);
  return { ok: true };
}
