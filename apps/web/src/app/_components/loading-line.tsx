/**
 * A thin line along the map's top edge while it loads: a short run of the
 * accent that sweeps across at an even pace, as any constant motion does,
 * fading in and out. With reduced motion it's a still line instead.
 */
export function LoadingLine({ busy }: { busy: boolean }) {
  return (
    <div
      aria-hidden="true"
      data-busy={busy}
      className="group pointer-events-none absolute inset-x-0 top-0 z-30 h-0.5 overflow-hidden opacity-0 transition-opacity duration-150 ease-out data-[busy=true]:opacity-100 data-[busy=true]:duration-300"
    >
      <span className="absolute inset-y-0 left-0 w-1/3 bg-info group-data-[busy=false]:animate-none motion-safe:animate-[map-loading_1.1s_linear_infinite] motion-reduce:w-full motion-reduce:opacity-60" />
    </div>
  );
}
