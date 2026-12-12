import { createHash } from "node:crypto";
import { prettyDateTime } from "@/lib/format";
import type { Contract, ContractParty } from "@/lib/types";
import { cn } from "@/components/ui";

/** 2026-01-05 → 2026년 1월 5일 */
function longDate(d: string | null) {
  if (!d) return "________";
  const [y, m, day] = d.split("-").map(Number);
  return `${y}년 ${m}월 ${day}일`;
}

/**
 * 계약서 한 장. 관리자와 기사 화면이 같은 모양을 봅니다.
 *
 * 본문 지문(SHA-256)을 화면에서 다시 계산해 보낸 시점과 같은지 보여 줍니다.
 * DB 에서도 막아 두었지만, 눈으로 확인할 수 있어야 믿을 수 있습니다.
 */
export default function ContractDocument({ contract }: { contract: Contract }) {
  const nowHash = createHash("sha256").update(contract.body, "utf8").digest("hex");
  const intact = nowHash === contract.body_hash;

  return (
    <article className="contract-doc rounded-2xl border border-ink/10 bg-white px-5 py-6 text-ink shadow-[0_1px_2px_rgba(20,22,26,0.04)] print:border-0 print:shadow-none">
      <h1 className="text-center text-[20px] font-extrabold tracking-tight">
        {contract.title}
      </h1>

      <div className="mt-5 space-y-2.5 text-[14px] leading-[1.75]">
        {contract.body.split(/\n{2,}/).map((para, i) => {
          const lines = para.split("\n");
          const isHeading = /^제\s*\d+\s*조/.test(lines[0]);
          return (
            <div key={i}>
              {lines.map((line, j) => (
                <p
                  key={j}
                  className={cn(
                    "whitespace-pre-wrap",
                    isHeading && j === 0 && "mt-3 font-bold",
                  )}
                >
                  {line}
                </p>
              ))}
            </div>
          );
        })}
      </div>

      <p className="mt-6 text-center text-[14px] font-semibold">
        {longDate((contract.worker_signed_at ?? contract.company_signed_at).slice(0, 10))}
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Party
          role="회사 (계약주)"
          party={contract.company}
          extra={[
            contract.company.ceo && ["대표자", contract.company.ceo],
            contract.company.biz_no && ["사업자등록번호", contract.company.biz_no],
            contract.company.address && ["주소", contract.company.address],
            contract.company.phone && ["연락처", contract.company.phone],
          ]}
          signature={contract.company_signature}
          signedAt={contract.company_signed_at}
        />
        <Party
          role="수탁자 (계약자)"
          party={contract.worker}
          extra={[
            contract.worker.phone && ["연락처", contract.worker.phone],
            contract.worker.vehicle_no && [
              "차량",
              [contract.worker.vehicle_no, contract.worker.vehicle_type]
                .filter(Boolean)
                .join(" · "),
            ],
          ]}
          signature={contract.worker_signature}
          signedAt={contract.worker_signed_at}
        />
      </div>

      <div className="mt-6 border-t border-ink/8 pt-3 text-[11px] leading-relaxed text-ink-4">
        <p>
          문서 지문(SHA-256) <span className="tnum font-mono">{contract.body_hash.slice(0, 16)}…</span>
          {" · "}
          {intact ? (
            <span className="font-semibold text-brand-600">보낸 뒤 바뀌지 않음 ✓</span>
          ) : (
            <span className="font-bold text-danger">본문이 보낸 때와 다릅니다</span>
          )}
        </p>
        <p>
          보낸 때 {prettyDateTime(contract.company_signed_at)}
          {contract.worker_signed_at &&
            ` · 계약자 서명 ${prettyDateTime(contract.worker_signed_at)}`}
          {contract.worker_sign_meta?.ip && ` · ${contract.worker_sign_meta.ip}`}
        </p>
      </div>
    </article>
  );
}

function Party({
  role,
  party,
  extra,
  signature,
  signedAt,
}: {
  role: string;
  party: ContractParty;
  extra: (false | "" | null | undefined | [string, string])[];
  signature: string | null;
  signedAt: string | null;
}) {
  const rows = extra.filter((r): r is [string, string] => Array.isArray(r));
  return (
    <div className="rounded-xl border border-ink/10 px-4 py-3.5">
      <p className="text-[11px] font-bold text-ink-4">{role}</p>
      <p className="mt-0.5 text-[16px] font-extrabold">{party.name || "________"}</p>
      {rows.length > 0 && (
        <dl className="mt-1.5 space-y-0.5 text-[12px] text-ink-3">
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <dt className="shrink-0 text-ink-4">{k}</dt>
              <dd className="min-w-0 break-all">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mt-3 flex h-20 items-center justify-center rounded-lg border border-dashed border-ink/15 bg-paper-2/40">
        {signature ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={signature} alt={`${party.name} 서명`} className="max-h-[72px] max-w-full" />
        ) : (
          <span className="text-[12px] font-semibold text-ink-4">서명 전</span>
        )}
      </div>
      {signedAt && signature && (
        <p className="mt-1 text-right text-[11px] text-ink-4">
          {prettyDateTime(signedAt)} 서명
        </p>
      )}
    </div>
  );
}
