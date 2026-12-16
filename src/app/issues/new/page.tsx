import type { Metadata } from "next";
import { NewIssue } from "@/components/screens/Loaders";

export const metadata: Metadata = { title: "Report issue" };
// The id / query is read in the client component (inside the layout's <Suspense>).
export default function Page() {
  return <NewIssue />;
}
