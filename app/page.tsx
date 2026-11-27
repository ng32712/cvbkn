"use client";

import { useSyncExternalStore } from "react";
import App from "../noor/App";

const emptySubscribe = () => () => {};

export default function HomePage() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!mounted) {
    return (
      <div className="min-h-screen bg-cream grain grid place-items-center">
        <div className="text-center">
          <div className="inline-grid place-items-center w-16 h-16 rounded-2xl bg-sun border-2 border-ink shadow-hard font-display text-2xl text-ink">
            ن
          </div>
          <p className="font-display text-xl uppercase tracking-wider mt-4 text-ink/70">NOOR</p>
        </div>
      </div>
    );
  }

  return <App />;
}
