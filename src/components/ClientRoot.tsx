"use client";

import Script from "next/script";
import type { PropsWithChildren } from "react";
import { useEffect, useLayoutEffect } from "react";

import { SiteMenuOverlay, SiteMenuProvider, SiteMenuToggle } from "@/components/site-menu";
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

  return (
    <SiteMenuProvider>
      <div className="flex min-h-screen flex-col overflow-x-clip bg-background">
        <main className="flex flex-1 flex-col overflow-x-clip">{children}</main>
      </div>
      <SiteMenuToggle />
      <SiteMenuOverlay />
      <Script src="/goodeyeclub_sound.js" onReady={applySound} />
    </SiteMenuProvider>
  );
}
