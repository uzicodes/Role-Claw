import type { Metadata } from "next";
import BugReportForm from "@/components/landing-page/BugReportForm";
import Navbar from "@/components/landing-page/hero/navbar";

export const metadata: Metadata = {
  title: "Report a Bug — RoleRadar",
  description: "Report an issue with RoleRadar.",
};

export default function BugReportPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F3EDE4] text-[#00403A]">
      <Navbar />
      <main className="flex-1 pt-[76px]">
        <BugReportForm />
      </main>
      <footer className="border-t border-[#00403A]/10 py-8 text-center text-xs text-[#00403A]/60">
        <span className="font-brand">RoleRadar</span> &bull; Automated Career
        Intelligence
      </footer>
    </div>
  );
}
