import type { Metadata } from "next";
import { Visualiser } from "@/components/visualiser/Visualiser";

export const metadata: Metadata = {
  title: "Visualiser",
  description: "Turn your artwork and track into a short promo video for Reels, TikTok and Shorts.",
};

export default function VisualiserPage() {
  return <Visualiser />;
}
