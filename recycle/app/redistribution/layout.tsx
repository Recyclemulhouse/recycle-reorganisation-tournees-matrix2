import { Suspense } from "react";

export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div>Chargement...</div>}>{children}</Suspense>;
}
