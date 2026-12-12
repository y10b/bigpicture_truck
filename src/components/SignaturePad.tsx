"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { cn } from "@/components/ui";

export type SignaturePadHandle = {
  /** 아무것도 안 그렸으면 null */
  toDataURL: () => string | null;
  clear: () => void;
};

/**
 * 손가락으로 서명하는 칸.
 *
 * 라이브러리 없이 캔버스에 직접 그립니다. 화면 배율(devicePixelRatio)만큼
 * 크게 그려야 휴대폰에서 서명이 뭉개지지 않습니다.
 * 내보낼 때는 투명 배경 PNG — 계약서 어느 바탕에 얹어도 자연스럽습니다.
 */
const SignaturePad = forwardRef<
  SignaturePadHandle,
  { className?: string; onChange?: (hasInk: boolean) => void }
>(function SignaturePad({ className, onChange }, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const inked = useRef(false);
  const [hasInk, setHasInk] = useState(false);

  // 칸 크기에 맞춰 캔버스 해상도를 잡습니다 (돌려도 다시 맞춥니다)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fit = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      // 크기를 바꾸면 그림이 지워지므로, 이미 그린 게 있으면 건드리지 않습니다
      if (inked.current) return;
      canvas.width = Math.round(rect.width * ratio);
      canvas.height = Math.round(rect.height * ratio);
      const ctx = canvas.getContext("2d")!;
      ctx.scale(ratio, ratio);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = "#14161a";
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const mark = () => {
    if (!inked.current) {
      inked.current = true;
      setHasInk(true);
      onChange?.(true);
    }
  };

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    last.current = point(e);
    // 점만 찍어도 남게 합니다
    const ctx = e.currentTarget.getContext("2d")!;
    const p = last.current;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.3, 0, Math.PI * 2);
    ctx.fillStyle = "#14161a";
    ctx.fill();
    mark();
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !last.current) return;
    e.preventDefault();
    const ctx = e.currentTarget.getContext("2d")!;
    const p = point(e);
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
  };

  const up = () => {
    drawing.current = false;
    last.current = null;
  };

  const clear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    inked.current = false;
    setHasInk(false);
    onChange?.(false);
  };

  useImperativeHandle(ref, () => ({
    toDataURL: () =>
      inked.current && canvasRef.current
        ? canvasRef.current.toDataURL("image/png")
        : null,
    clear,
  }));

  return (
    <div className={cn("relative", className)}>
      <canvas
        ref={canvasRef}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={up}
        // 서명하다가 화면이 같이 스크롤되면 안 됩니다
        style={{ touchAction: "none" }}
        className="block h-44 w-full rounded-xl border-2 border-dashed border-ink/20 bg-white"
        aria-label="서명하는 칸"
      />
      {!hasInk && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[14px] font-semibold text-ink-4">
          여기에 손가락으로 서명해 주세요
        </span>
      )}
      <button
        type="button"
        onClick={clear}
        className="absolute top-2 right-2 rounded-lg bg-paper-2 px-2.5 py-1 text-[12px] font-bold text-ink-3 active:bg-ink/10"
      >
        지우기
      </button>
    </div>
  );
});

export default SignaturePad;
