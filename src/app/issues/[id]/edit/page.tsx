import type { Metadata } from "next";
import { EditIssue } from "@/components/screens/Loaders";

export const metadata: Metadata = { title: "Edit issue" };
// The id / query is read in the client component (inside the layout's <Suspense>).
export default function Page() {
  return <EditIssue />;
}
