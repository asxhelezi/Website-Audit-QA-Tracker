import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { ButtonLink, LoadingRows, PageHeader } from "@/components/ui";
import { IssueBrowser } from "@/components/issues/IssueBrowser";

export const metadata: Metadata = { title: "Issues" };
export default function Page() {
  return (
    <>
      <PageHeader
        title="Issues"
        subtitle="Search and filter every logged issue."
        actions={
          <ButtonLink variant="primary" href="/issues/new">
            <Plus aria-hidden className="size-4" /> Report issue
          </ButtonLink>
        }
      />
      <Suspense fallback={<LoadingRows rows={6} />}>
        <IssueBrowser split />
      </Suspense>
    </>
  );
}
