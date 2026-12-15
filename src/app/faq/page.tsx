import type { Metadata } from "next";
import FaqSection from "@/components/landing-page/FaqSection";
import Navbar from "@/components/landing-page/hero/navbar";

export const metadata: Metadata = {
  title: "FAQ — RoleRadar",
  description:
    "Frequently asked questions about RoleRadar's automated job scraping, BYOK AI matching, and daily email digests.",
};

export default function FaqPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F3EDE4] text-[#00403A]">
      <Navbar />
      <main className="flex-1 pt-[76px]">
        <FaqSection />
      </main>
      <footer className="border-t border-[#00403A]/10 py-8 text-center text-xs text-[#00403A]/60">
        <span className="font-brand">RoleRadar</span> &bull; Automated Career
        Intelligence
      </footer>
    </div>
  );
}
