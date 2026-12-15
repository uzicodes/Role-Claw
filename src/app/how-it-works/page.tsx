import type { Metadata } from "next";
import HowItWorksSection from "@/components/landing-page/HowItWorksSection";
import Navbar from "@/components/landing-page/hero/navbar";

export const metadata: Metadata = {
  title: "How It Works — RoleRadar",
  description:
    "Learn how RoleRadar finds new roles, removes duplicate listings, and delivers a personalized job digest.",
};

export default function HowItWorksPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F3EDE4] text-[#00403A]">
      <Navbar />
      <main className="flex-1 pt-[76px]">
        <h1 className="sr-only">How It Works</h1>
        <HowItWorksSection theme="light" />
      </main>
      <footer className="border-t border-[#00403A]/10 py-8 text-center text-xs text-[#00403A]/60">
        <span className="font-brand">RoleRadar</span> &bull; Automated Career
        Intelligence
      </footer>
    </div>
  );
}
