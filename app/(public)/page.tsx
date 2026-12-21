import { AiRecommend } from "@/components/home/ai-recommend";
import { Hero } from "@/components/home/hero";
import { HomeCommunity } from "@/components/home/home-community";
import { HomeDiscovery } from "@/components/home/home-discovery";
import { HowItWorks } from "@/components/home/how-it-works";
import { SellerCta } from "@/components/home/seller-cta";
import { WhyPixelMart } from "@/components/home/why-pixelmart";

export default function HomePage() {
  return (
    <>
      <Hero />
      <HomeDiscovery />
      <AiRecommend />
      <HomeCommunity />
      <WhyPixelMart />
      <HowItWorks />
      <SellerCta />
    </>
  );
}
