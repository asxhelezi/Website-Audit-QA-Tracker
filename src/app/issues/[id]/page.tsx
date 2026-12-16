import type { Metadata } from "next";
import { IssuePage } from "@/components/screens/Loaders";

export const metadata: Metadata = { title: "Issue" };
// The id / query is read in the client component (inside the layout's <Suspense>).
export default function Page() {
  return <IssuePage />;
}
