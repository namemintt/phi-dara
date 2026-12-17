"use client";

import { useEffect, useRef } from "react";

/** A centred card over a dimmed page. Esc or a click outside closes it. */
export function Modal({
  open,
  onClose,
  label,
  children,
  align = "center",
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: React.ReactNode;
  align?: "center" | "top";
}) {
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className={`fixed inset-0 z-50 flex justify-center bg-ink/30 px-4 backdrop-blur-[2px] ${
        align === "top" ? "items-start pt-[12vh]" : "items-end pb-4 sm:items-center sm:pb-0"
      }`}
      onMouseDown={(e) => {
        if (!card.current?.contains(e.target as Node)) onClose();
      }}
    >
      <div
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-[24px] border border-line bg-card p-5 shadow-xl sm:p-6"
      >
        {children}
      </div>
    </div>
  );
}
