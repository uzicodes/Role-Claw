"use client";

import { useEffect, useState } from "react";
import PageLoaderArtwork from "@/components/PageLoaderArtwork";

export default function PageLoader() {
  const [isMounted, setIsMounted] = useState(true);
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    let isFinished = false;
    let bodyScrollRestored = false;
    let fadeTimeout: number | undefined;
    let unmountTimeout: number | undefined;

    const restoreBodyScroll = () => {
      if (bodyScrollRestored) return;
      document.body.style.overflow = previousOverflow;
      bodyScrollRestored = true;
    };

    const finishLoading = () => {
      if (isFinished) return;
      isFinished = true;
      restoreBodyScroll();
      setIsFadingOut(true);
      unmountTimeout = window.setTimeout(() => setIsMounted(false), 300);
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("load", finishLoading, { once: true });

    if (document.readyState === "complete") {
      fadeTimeout = window.setTimeout(finishLoading, 0);
    }

    const fallbackTimeout = window.setTimeout(finishLoading, 2500);

    return () => {
      window.removeEventListener("load", finishLoading);
      window.clearTimeout(fallbackTimeout);
      if (fadeTimeout !== undefined) window.clearTimeout(fadeTimeout);
      if (unmountTimeout !== undefined) window.clearTimeout(unmountTimeout);
      restoreBodyScroll();
    };
  }, []);

  if (!isMounted) return null;

  return (
    <div
      role="status"
      aria-label="Loading"
      className={`fixed inset-0 z-[9999] flex items-center justify-center bg-neutral-950 ${
        isFadingOut
          ? "pointer-events-none opacity-0 transition-opacity duration-300"
          : "opacity-100"
      }`}
    >
      <PageLoaderArtwork />
    </div>
  );
}
