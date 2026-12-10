import type { Metadata } from "next";
import { Docs } from "@/components/docs/docs";
import { SmoothScroll } from "@/components/smooth-scroll";

export const metadata: Metadata = { title: "Docs" };

export default function DocsPage() {
  return (
    <SmoothScroll>
      <Docs />
    </SmoothScroll>
  );
}
