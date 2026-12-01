import { Suspense } from "react";
import { MapApp } from "./_components/map-app";

export default function Page() {
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-secondary">
      {/* The filters live in the page's address, which is only known in the browser. */}
      <Suspense fallback={null}>
        <MapApp />
      </Suspense>
    </main>
  );
}
