import { LandingAssistantDemo } from "@/components/landing/LandingAssistantDemo";
import { LandingClosingAndFooter } from "@/components/landing/LandingClosingAndFooter";
import { LandingFeatures } from "@/components/landing/LandingFeatures";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { LandingHero } from "@/components/landing/LandingHero";
import { LandingWorkflow } from "@/components/landing/LandingWorkflow";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <LandingHeader />
      <main>
        <LandingHero />
        <LandingWorkflow />
        <LandingFeatures />
        <LandingAssistantDemo />
        <LandingClosingAndFooter />
      </main>
    </div>
  );
}
