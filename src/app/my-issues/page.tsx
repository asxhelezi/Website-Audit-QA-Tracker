import type { Metadata } from "next";
import { MyWork } from "@/components/screens/MyWork";

export const metadata: Metadata = { title: "My work" };
export default function Page() {
  return <MyWork />;
}
