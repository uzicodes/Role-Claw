"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import BugReportForm from "./BugReportForm";

export default function BugReportModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-label="Report a bug"
      onClose={onClose}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border-0 bg-transparent p-0 backdrop:bg-black/70"
    >
      <div className="relative">
        <button
          type="button"
          aria-label="Close bug report"
          onClick={() => dialogRef.current?.close()}
          className="absolute right-4 top-4 z-10 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#00403A]/20 bg-white/80 text-[#00403A] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00403A]"
        >
          <X aria-hidden="true" size={20} />
        </button>
        <BugReportForm />
      </div>
    </dialog>
  );
}
