import { AiRecommend } from "@/components/home/ai-recommend";
import { Hero } from "@/components/home/hero";
import { HomeCommunity } from "@/components/home/home-community";
import { HomeDiscovery } from "@/components/home/home-discovery";
import { HowItWorks } from "@/components/home/how-it-works";
import { Reveal } from "@/components/home/reveal";
import { SellerCta } from "@/components/home/seller-cta";
import { WhyPixelMart } from "@/components/home/why-pixelmart";

export default function HomePage() {
  return (
    <>
      <Hero />
      <HomeDiscovery />
      <AiRecommend />
      <Reveal>
        <HomeCommunity />
      </Reveal>
      <Reveal>
        <WhyPixelMart />
      </Reveal>
      <Reveal>
        <HowItWorks />
      </Reveal>
      <Reveal>
        <SellerCta />
      </Reveal>
    </>
  );
}
