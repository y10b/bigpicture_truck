import { Badge } from "@/components/ui";
import type { Contract } from "@/lib/types";

export default function StatusBadge({ status }: { status: Contract["status"] }) {
  if (status === "signed") return <Badge tone="brand">서명 완료</Badge>;
  if (status === "void") return <Badge>취소됨</Badge>;
  return <Badge tone="accent">서명 대기</Badge>;
}
