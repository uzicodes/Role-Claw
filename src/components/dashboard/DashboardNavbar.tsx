"use client";

import Image from "next/image";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";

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
  return (
    <header className="sticky top-4 z-30 w-full px-4">
      <nav
        aria-label="Main navigation"
        className="relative mx-auto flex min-h-16 w-full max-w-5xl flex-wrap items-center justify-between gap-y-2 rounded-2xl border border-[#00574f]/70 bg-[#00332e]/90 px-4 py-2 shadow-lg shadow-black/10 backdrop-blur-md sm:rounded-full sm:px-7 md:h-16 md:flex-nowrap md:py-0"
      >
          <Link
            aria-label="RoleRadar home"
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
            <span className="font-brand">RoleRadar</span>
          </Link>

          <div className="order-3 flex w-full items-center justify-center gap-5 overflow-x-auto pb-1 md:absolute md:left-1/2 md:order-none md:w-auto md:-translate-x-1/2 md:pb-0">
            <Link
              className={`${navigationClassName} text-[10px] sm:text-xs md:text-sm`}
              href="/how-it-works"
              style={navigationTextStyle}
            >
              HOW IT WORKS
            </Link>
            <Link
              className={`${navigationClassName} text-[10px] sm:text-xs md:text-sm`}
              href="/faq"
              style={navigationTextStyle}
            >
              FAQs
            </Link>
            <Link
              href="/bug-report"
              className={`${navigationClassName} whitespace-nowrap text-[10px] sm:text-xs md:text-sm`}
              style={navigationTextStyle}
            >
              BUG REPORT
            </Link>
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <UserButton />
          </div>
      </nav>
    </header>
  );
}
