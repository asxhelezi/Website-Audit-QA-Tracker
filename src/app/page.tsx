// "/" sends Testers to the dashboard and Developers to their own work.
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useView } from "@/lib/view-context";
import { LoadingRows } from "@/components/ui";

export default function Home() {
  const { ready, role } = useView();
  const router = useRouter();
  useEffect(() => {
    if (ready) router.replace(role === "developer" ? "/my-issues" : "/dashboard");
  }, [ready, role, router]);
  return <LoadingRows rows={3} />;
}
