import type { Metadata } from "next";
import { EditWebsite } from "@/components/screens/Loaders";

export const metadata: Metadata = { title: "Edit website" };
// The id / query is read in the client component (inside the layout's <Suspense>).
export default function Page() {
  return <EditWebsite />;
}
