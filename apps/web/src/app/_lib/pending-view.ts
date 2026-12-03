/** The last hand-selected view can be shared while the address bar waits for a pause. */
export function createPendingView() {
  let pending: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const pause = () => clearTimeout(timer);
  const reset = () => {
    pause();
    pending = null;
  };

  return {
    pause,
    reset,
    settle(handView: string | null, write: (at: string) => Promise<unknown>) {
      pause();
      // An automatic move may postpone a hand-selected view but cannot replace it.
      if (handView !== null) pending = handView;
      const at = pending;
      if (at === null) return;
      timer = setTimeout(() => {
        void write(at).then(
          () => {
            if (pending === at) pending = null;
          },
          () => {
            // Keep the share link current even if the browser refused the history write.
          },
        );
      }, 400);
    },
    shareUrl(href: string) {
      if (pending === null) return href;
      const url = new URL(href);
      url.searchParams.set("at", pending);
      return url.href;
    },
  };
}
