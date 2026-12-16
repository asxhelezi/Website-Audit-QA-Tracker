import type { Metadata } from "next";
import { Retest } from "@/components/screens/Retest";

export const metadata: Metadata = { title: "Needs retest" };
export default function Page() {
  return <Retest />;
}
