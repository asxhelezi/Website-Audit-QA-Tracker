import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { WebsiteForm } from "@/components/screens/Websites";
import { BackLink } from "@/components/screens/Loaders";

export const metadata: Metadata = { title: "Add website" };
export default function Page() {
  return (
    <>
      <PageHeader back={<BackLink href="/websites" label="Websites" />} title="Add website" subtitle="Name and base URL of a site you want to audit." />
      <WebsiteForm />
    </>
  );
}
