import type { Metadata } from "next";
import { Board } from "@/components/screens/Board";

export const metadata: Metadata = { title: "Board" };
export default function Page() {
  return <Board />;
}
