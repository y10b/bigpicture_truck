"use client";

import { useEffect, useState } from "react";

/**
 * 인쇄 / PDF 로 저장.
 * 컴퓨터 브라우저에서 누르면 인쇄 창이 뜨고, 거기서 'PDF 로 저장' 을 고르면 됩니다.
 * 안드로이드 앱 안에서는 인쇄 창이 안 떠서 앱에서는 숨깁니다.
 * (서버에서 그릴 때는 앱인지 모르니, 화면에 붙은 뒤에 판단합니다)
 */
export default function PrintButton() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const cap = (window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    }).Capacitor;
    setShow(!cap?.isNativePlatform?.());
  }, []);

  if (!show) return null;
  return (
    <button
      onClick={() => window.print()}
      className="rounded-lg border border-ink/12 px-2.5 py-1 text-[12px] font-bold text-ink-3 active:bg-ink/5"
    >
      인쇄 · PDF
    </button>
  );
}
