import WalkingCrowd from "./WalkingCrowd";
import Navbar from "./navbar";

export default function HeroSection() {
  return (
    <main className="relative isolate min-h-screen w-full overflow-hidden bg-[#00403A]">
      <Navbar />
      <section
        aria-labelledby="hero-heading"
        className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col items-center px-4 pt-[18vh] text-center sm:px-6"
      >
        <h1
          className="max-w-full font-monarch text-[clamp(1.75rem,7.5vw,2.25rem)] font-bold leading-[1.15] tracking-[0.01em] sm:text-8xl sm:leading-[0.95] sm:tracking-[0.02em] lg:text-[108px]"
          id="hero-heading"
        >
          <span className="block whitespace-nowrap text-[#F3EDE4]">Find the right role</span>
          <span className="mt-1 block whitespace-nowrap text-[#55DD4A]">before the crowd</span>
        </h1>
        <p
          className="mt-6 max-w-4xl text-center"
          style={{
            color: "#e3ded9",
            fontSize: "14px",
            fontWeight: 500,
            letterSpacing: "0.25px",
            lineHeight: "20px",
          }}
        >
          Automated Job Scraping and Smart Filtering that works while you
          Sleep. Notifies you while you get up.
        </p>
      </section>
      <WalkingCrowd />
    </main>
  );
}
