import type { Metadata } from "next";
import { Panel } from "@/components/panel/panel";

export const metadata: Metadata = { title: "App" };

export default function AppPage() {
  return <Panel />;
}
