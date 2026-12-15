import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import { clerkAuthAppearance } from "@/lib/clerkAuthAppearance";

const signInAppearance = {
  ...clerkAuthAppearance,
  elements: {
    ...clerkAuthAppearance.elements,
    headerTitle: "clerk-auth-title hidden",
  },
};

export default function SignInPage() {
  return (
    <main className="clerk-auth-page flex min-h-screen items-center justify-center px-4 py-12">
      <div className="flex w-full flex-col items-center gap-4">
        <h1 className="text-center text-2xl font-semibold text-[#54DD4A]">
          Sign in to <span className="font-brand">RoleRadar</span>
        </h1>
        <Suspense fallback={null}>
          <SignIn
            signUpUrl="/sign-up"
            appearance={signInAppearance}
          />
        </Suspense>
      </div>
    </main>
  );
}
