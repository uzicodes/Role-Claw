import Image from "next/image";
import { Suspense } from "react";
import JobsInbox from "@/components/JobsInbox";
import ByokSettingsCard from "@/components/dashboard/ByokSettingsCard";
import DashboardNavbar from "@/components/dashboard/DashboardNavbar";
import DigestFeedPanel from "@/components/dashboard/DigestFeedPanel";
import { getOrBuildCachedDigest } from "@/lib/digest-builder";
import { prisma } from "@/lib/prisma";
import { syncCurrentUser } from "@/lib/currentUser";

function JobsSkeleton() {
  return (
    <div className="space-y-8 animate-pulse">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 p-6 rounded-2xl bg-[#00332e]/50 border border-[#00574f]/50">
        <div className="lg:w-1/4 space-y-3">
          <div className="h-5 w-24 bg-[#004d45] rounded-full" />
          <div className="h-8 w-44 bg-[#004d45] rounded-lg" />
          <div className="h-16 w-full bg-[#002824] rounded-xl" />
        </div>
        <div className="flex-1 flex justify-center">
          <div className="h-64 w-full max-w-[320px] bg-[#004d45]/70 rounded-2xl" />
        </div>
        <div className="lg:w-1/4 flex flex-col lg:items-end gap-3">
          <div className="h-8 w-28 bg-[#002824] rounded-full border border-[#00574f]" />
          <div className="h-5 w-44 bg-[#002824] rounded" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="flex flex-col justify-between rounded-xl border border-[#00574f]/50 bg-[#00332e]/40 p-4 space-y-3"
          >
            <div className="space-y-2.5">
              <div className="flex justify-between items-center">
                <div className="h-3 w-16 bg-[#004d45] rounded" />
                <div className="h-3 w-20 bg-[#004d45]/70 rounded" />
              </div>
              <div className="h-5 w-3/4 bg-[#004d45] rounded" />
            </div>
            <div className="pt-2.5 border-t border-[#00574f]/40 flex justify-between items-center">
              <div className="h-6 w-24 bg-[#004d45] rounded-md" />
              <div className="h-6 w-20 bg-[#004d45] rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

async function JobsContent() {
  const jobs = await prisma.job.findMany({
    orderBy: { createdAt: "desc" },
  });

  return <JobsInbox jobs={jobs} />;
}

async function ByokSettings() {
  const user = await syncCurrentUser();
  if (!user) return null;

  const settings = await prisma.user.findUnique({
    where: { clerkUserId: user.clerkUserId },
    select: {
      aiProvider: true,
      keyLastFour: true,
      digestEmail: true,
      digestEmailVerified: true,
      digestEnabled: true,
      preferredKeywords: true,
      preferredLocations: true,
    },
  });
  if (!settings) return null;

  return (
    <ByokSettingsCard
      currentProvider={settings.aiProvider}
      keyLastFour={settings.keyLastFour}
      primaryEmail={user.email}
      digestEmail={settings.digestEmail}
      digestEmailVerified={settings.digestEmailVerified}
      digestEnabled={settings.digestEnabled}
      preferredKeywords={settings.preferredKeywords}
      preferredLocations={settings.preferredLocations}
    />
  );
}

async function DigestFeed() {
  const user = await syncCurrentUser();
  if (!user) return null;

  const profile = await prisma.user.findUnique({
    where: { clerkUserId: user.clerkUserId },
    select: {
      id: true,
      aiProvider: true,
      encryptedApiKey: true,
      iv: true,
      authTag: true,
      lastDigestSentAt: true,
      preferredKeywords: true,
      preferredLocations: true,
    },
  });
  if (!profile) return null;

  const [digest, shortlistRows] = await Promise.all([
    getOrBuildCachedDigest(profile),
    prisma.jobShortlist.findMany({
      where: { userId: profile.id },
      orderBy: { createdAt: "desc" },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            company: true,
            location: true,
            salary: true,
            experienceRequired: true,
            link: true,
          },
        },
      },
    }),
  ]);

  return (
    <DigestFeedPanel
      initialDigest={digest}
      initialShortlistedJobs={shortlistRows.map((row) => row.job)}
    />
  );
}

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-[#00403A] text-[#A4F002] flex flex-col font-sans selection:bg-[#A4F002]/30 selection:text-[#A4F002]">
      <DashboardNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        <Suspense fallback={null}>
          <ByokSettings />
        </Suspense>
        <Suspense fallback={null}>
          <DigestFeed />
        </Suspense>
        <Suspense fallback={<JobsSkeleton />}>
          <JobsContent />
        </Suspense>
      </main>

      <footer className="flex items-center justify-center gap-2 w-full border-t border-[#00574f]/50 py-6 text-center text-xs text-[#A4F002]/70">
        <Image
          src="/logo.webp"
          alt=""
          aria-hidden="true"
          width={20}
          height={20}
          className="h-5 w-5 object-contain"
        />
        <span>
          <span className="font-brand">RoleClaw</span> - Automated Career
          Intelligence
        </span>
      </footer>
    </div>
  );
}
