"use client";

import { Show, UserButton } from "@clerk/nextjs";
import Image from "next/image";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import BugReportModal from "../BugReportModal";

const navigationTextStyle = {
  fontSize: "14px",
  fontWeight: 500,
  lineHeight: "20px",
  letterSpacing: "0.25px",
  color: "#e3ded9",
};

export default function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isBugReportOpen, setIsBugReportOpen] = useState(false);

  useEffect(() => {
    const desktopMediaQuery = window.matchMedia("(min-width: 768px)");
    const closeMobileMenuOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setIsMobileMenuOpen(false);
      }
    };

    desktopMediaQuery.addEventListener("change", closeMobileMenuOnDesktop);

    return () =>
      desktopMediaQuery.removeEventListener("change", closeMobileMenuOnDesktop);
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-30 border-b border-white/5 bg-[#00403A]/90 backdrop-blur-md">
      <nav
        aria-label="Main navigation"
        className="relative mx-auto flex min-h-[76px] w-full max-w-[1440px] items-center justify-between px-4 py-2 sm:px-6 md:h-[76px] md:py-0"
      >
        <Link
          aria-label="RoleRadar home"
          className="flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight text-[#F3EDE4] sm:text-[22px]"
          href="/"
        >
          <Image
            alt=""
            aria-hidden="true"
            className="h-7 w-7 object-contain sm:h-8 sm:w-8"
            height={32}
            src="/logo.webp"
            width={32}
          />
          <span className="font-brand">Role Radar</span>
        </Link>

        <div className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-8 md:flex">
          <Link
            className="transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#55DD4A]"
            href="/how-it-works"
            style={navigationTextStyle}
          >
            HOW IT WORKS
          </Link>
          <Link
            className="transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#55DD4A]"
            href="/faq"
            style={navigationTextStyle}
          >
            FAQs
          </Link>
          <Link
            href="/bug-report"
            className="cursor-pointer transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#55DD4A]"
            style={navigationTextStyle}
          >
            BUG REPORT
          </Link>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2 md:gap-3">
          <Suspense
            fallback={
              <Link
                className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#566053] px-3 text-xs font-medium tracking-[0.25px] text-[#e3ded9] transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55DD4A] sm:h-[42px] sm:px-4 sm:text-[14px]"
                href="/sign-in"
              >
                LOGIN
              </Link>
            }
          >
            <Show when="signed-out">
              <Link
                href="/sign-in"
                className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#566053] px-3 text-xs font-medium tracking-[0.25px] text-[#e3ded9] transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55DD4A] sm:h-[42px] sm:px-4 sm:text-[14px]"
              >
                LOGIN
              </Link>
            </Show>
            <Show when="signed-in">
              <Link
                className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#566053] px-3 text-xs font-medium tracking-[0.25px] text-[#e3ded9] transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55DD4A] sm:h-[42px] sm:px-4 sm:text-[14px]"
                href="/dashboard"
              >
                DASHBOARD
              </Link>
              <UserButton />
            </Show>
          </Suspense>
          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={isMobileMenuOpen}
            onClick={() => setIsMobileMenuOpen((isOpen) => !isOpen)}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[#566053] text-[#e3ded9] transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55DD4A] md:hidden"
          >
            {isMobileMenuOpen ? (
              <X aria-hidden="true" size={20} />
            ) : (
              <Menu aria-hidden="true" size={20} />
            )}
          </button>
        </div>

        {isMobileMenuOpen && (
          <div className="absolute inset-x-0 top-full border-t border-white/10 bg-[#00332E] px-4 py-3 shadow-xl md:hidden sm:px-6">
            <div className="flex flex-col">
              <Link
                className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium tracking-[0.25px] text-[#e3ded9] transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55DD4A]"
                href="/#how-it-works"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                HOW IT WORKS
              </Link>
              <Link
                className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium tracking-[0.25px] text-[#e3ded9] transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55DD4A]"
                href="/#faq"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                FAQs
              </Link>
              <button
                type="button"
                className="flex min-h-11 items-center rounded-lg px-3 text-left text-sm font-medium tracking-[0.25px] text-[#e3ded9] transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55DD4A]"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsBugReportOpen(true);
                }}
              >
                BUG REPORT
              </button>
            </div>
          </div>
        )}
      </nav>
      <BugReportModal
        isOpen={isBugReportOpen}
        onClose={() => setIsBugReportOpen(false)}
      />
    </header>
  );
}
