import { Hero } from "@/components/landing/hero";
import { Footer, HowItWorks, Keywords, Roles } from "@/components/landing/sections";
import { SmoothScroll } from "@/components/smooth-scroll";

export default function Home() {
  return (
    <SmoothScroll>
      <main>
        <Hero />
        {/* Everything after the hero scrolls up and covers it. */}
        <div className="relative z-10 rounded-t-[2rem] bg-canvas shadow-[0_-24px_60px_-12px_rgba(0,0,0,0.6)]">
          <HowItWorks />
          <Keywords />
          <Roles />
          <Footer />
        </div>
      </main>
    </SmoothScroll>
  );
}
