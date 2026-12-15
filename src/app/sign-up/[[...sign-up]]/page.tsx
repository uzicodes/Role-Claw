import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import { clerkAuthAppearance } from "@/lib/clerkAuthAppearance";

const signUpAppearance = {
  ...clerkAuthAppearance,
  elements: {
    ...clerkAuthAppearance.elements,
    headerTitle: "clerk-auth-title hidden",
  },
};

export default function SignUpPage() {
  return (
    <main className="clerk-auth-page flex min-h-screen items-center justify-center px-4 py-12">
      <div className="flex w-full flex-col items-center gap-4">
        <h1 className="text-center text-2xl font-semibold text-[#54DD4A]">
          Create your account
        </h1>
        <Suspense fallback={null}>
          <SignUp
            signInUrl="/sign-in"
            appearance={signUpAppearance}
          />
        </Suspense>
      </div>
    </main>
  );
}
