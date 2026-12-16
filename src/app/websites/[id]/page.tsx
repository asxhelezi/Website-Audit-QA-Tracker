import type { Metadata } from "next";
import { WebsiteDetail } from "@/components/screens/Websites";

export const metadata: Metadata = { title: "Website" };
// The id / query is read in the client component (inside the layout's <Suspense>).
export default function Page() {
  return <WebsiteDetail />;
}
