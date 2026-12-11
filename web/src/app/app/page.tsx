import type { Metadata } from "next";
import { Panel } from "@/components/panel/panel";

export const metadata: Metadata = { title: "Agreements" };

export default function AppPage() {
  return <Panel />;
}
