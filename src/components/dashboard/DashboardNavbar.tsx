"use client";

import Image from "next/image";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";

const navigationTextStyle = {
  fontSize: "14px",
  fontWeight: 500,
  lineHeight: "20px",
  letterSpacing: "0.25px",
  color: "#e3ded9",
};

const navigationClassName =
  "shrink-0 transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#55DD4A]";

export default function DashboardNavbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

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
    <header className="sticky top-4 z-30 w-full px-4">
      <nav
        aria-label="Main navigation"
        className="relative mx-auto flex min-h-16 w-full max-w-5xl flex-wrap items-center justify-between rounded-2xl border border-[#00574f]/70 bg-[#00332e]/90 px-4 py-2 shadow-lg shadow-black/10 backdrop-blur-md sm:rounded-full sm:px-7 md:h-16 md:flex-nowrap md:py-0"
      >
        <Link
          aria-label="RoleClaw home"
          className="flex shrink-0 items-center gap-3 text-xl font-extrabold tracking-tight text-[#A4F002]"
          href="/"
        >
          <Image
            src="/logo.webp"
            alt=""
            aria-hidden="true"
            width={40}
            height={40}
            className="h-10 w-10 object-contain"
          />
          <span className="font-brand">RoleClaw</span>
        </Link>

        <div className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-8 md:flex">
          <Link
            className={`${navigationClassName} whitespace-nowrap`}
            href="/how-it-works"
            style={navigationTextStyle}
          >
            HOW IT WORKS
          </Link>
          <Link
            className={navigationClassName}
            href="/faq"
            style={navigationTextStyle}
          >
            FAQs
          </Link>
          <Link
            href="/bug-report"
            className={`${navigationClassName} whitespace-nowrap`}
            style={navigationTextStyle}
          >
            BUG REPORT
          </Link>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <UserButton />
          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={isMobileMenuOpen}
            onClick={() => setIsMobileMenuOpen((isOpen) => !isOpen)}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[#00574f]/70 text-[#e3ded9] transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55DD4A] md:hidden"
          >
            {isMobileMenuOpen ? (
              <X aria-hidden="true" size={20} />
            ) : (
              <Menu aria-hidden="true" size={20} />
            )}
          </button>
        </div>

        <div className="flex w-full justify-center md:hidden">
          <Link
            className="flex min-h-11 items-center px-3 text-sm font-medium tracking-[0.25px] text-[#e3ded9] transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55DD4A]"
            href="/how-it-works"
          >
            HOW IT WORKS
          </Link>
        </div>

        {isMobileMenuOpen && (
          <div className="absolute inset-x-0 top-full mt-2 rounded-2xl border border-[#00574f]/70 bg-[#00332e] p-2 shadow-xl md:hidden">
            <div className="flex flex-col">
              <Link
                className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium tracking-[0.25px] text-[#e3ded9] transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55DD4A]"
                href="/faq"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                FAQs
              </Link>
              <Link
                href="/bug-report"
                className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium tracking-[0.25px] text-[#e3ded9] transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55DD4A]"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                BUG REPORT
              </Link>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
