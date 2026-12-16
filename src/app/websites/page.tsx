import type { Metadata } from "next";
import { WebsitesList } from "@/components/screens/Websites";

export const metadata: Metadata = { title: "Websites" };
export default function Page() {
  return <WebsitesList />;
}
