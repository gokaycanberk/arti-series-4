"use client";

import Script from "next/script";
import type { PropsWithChildren } from "react";
import { useEffect, useLayoutEffect } from "react";

import { SoundToggle } from "@/components/SoundToggle";
import { SiteMenuOverlay, SiteMenuProvider, SiteMenuToggle } from "@/components/site-menu";
import { initAnalytics } from "@/lib/analytics";
import { applySound, initSound } from "@/lib/sound";
import { useGameStore } from "@/stores/gameStore";

/**
 * Stem layout — modallar ve global navigasyon; sayfa içerikleri `children` olarak gelir.
 */
export function ClientRoot({ children }: PropsWithChildren) {
  const hydrateNicknameFromStorage = useGameStore(
    (s) => s.hydrateNicknameFromStorage,
  );

  useLayoutEffect(() => {
    hydrateNicknameFromStorage();
  }, [hydrateNicknameFromStorage]);

  useEffect(() => initSound(), []);
  useEffect(() => initAnalytics(), []);

  return (
    <SiteMenuProvider>
      <div className="flex min-h-screen flex-col overflow-x-clip bg-background">
        <main className="flex flex-1 flex-col overflow-x-clip">{children}</main>
      </div>
      <SiteMenuToggle />
      <SoundToggle />
      <SiteMenuOverlay />
      <Script src="/goodeyeclub_sound.js" onReady={applySound} />
    </SiteMenuProvider>
  );
}
