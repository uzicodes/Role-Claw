import HeroSection from "@/components/landing-page/hero/HeroSection";
import FaqSection from "@/components/landing-page/FaqSection";
import HowItWorksSection from "@/components/landing-page/HowItWorksSection";

export default function HomePage() {
  return (
    <div className="min-h-screen w-full overflow-x-hidden">
      <HeroSection />
      <HowItWorksSection />
      <FaqSection />
    </div>
  );
}
