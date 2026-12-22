import type { Metadata } from "next";
import BugReportForm from "@/components/landing-page/BugReportForm";
import Navbar from "@/components/landing-page/hero/navbar";

export const metadata: Metadata = {
  title: "Report a Bug — RoleClaw",
  description: "Report an issue with RoleClaw.",
};

export default function BugReportPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#00403A] text-[#F3EDE4]">
      <Navbar />
      <main className="flex-1 pt-[76px]">
        <BugReportForm />
      </main>
      <footer className="border-t border-white/10 py-8 text-center text-xs text-white/60">
        <span className="font-brand">RoleClaw</span> &bull; Automated Career
        Intelligence
      </footer>
    </div>
  );
}
