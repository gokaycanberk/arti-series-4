"use client";

import gsap from "gsap";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

import { StudyoCredit } from "@/components/StudyoCredit";
import {
  SHELL_LOGO_HEIGHT,
  SHELL_LOGO_TOP,
  SHELL_LOGO_WIDTH,
} from "@/lib/gameShellLayout";
import { useIsPhone } from "@/lib/useIsPhone";
import { MENU_BLUR_IN_DURATION, MENU_BLUR_OUT_DURATION } from "./constants";
import { useSiteMenu } from "./SiteMenuContext";

/**
 * Menü açıkken logo ve imza net kalır. Sayfadakiler bulanık zeminin altında
 * kaldığı için aynı yerde birer kopya gösterilir, asılları (.site-chrome) o
 * sırada gizlenir — bulanık izleri görünmez.
 */
export function SiteMenuChrome() {
  const { isOpen, closeAll, lockRef } = useSiteMenu();
  const isHome = usePathname() === "/";
  const isPhone = useIsPhone();
  const logoRef = useRef<HTMLDivElement>(null);
  const creditRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const parts = [
      { el: logoRef.current, onPage: ".site-chrome-logo" },
      { el: creditRef.current, onPage: ".site-chrome-credit" },
    ];
    const { dataset } = document.body;

    if (isOpen) {
      dataset.siteMenu = "open";
      for (const { el, onPage } of parts) {
        if (!el) continue;
        gsap.killTweensOf(el);
        gsap.set(el, { visibility: "visible" });
        if (document.querySelector(onPage)) gsap.set(el, { opacity: 1 });
        else gsap.to(el, { opacity: 1, duration: MENU_BLUR_IN_DURATION });
      }
      return;
    }

    // Kapanış: bulanık zemin tamamen kalkınca yerini sayfadakiler alır
    for (const { el, onPage } of parts) {
      if (!el) continue;
      if (document.querySelector(onPage)) continue;
      gsap.to(el, { opacity: 0, duration: MENU_BLUR_OUT_DURATION });
    }
    const swap = gsap.delayedCall(MENU_BLUR_OUT_DURATION, () => {
      delete dataset.siteMenu;
      for (const { el } of parts) {
        if (el) gsap.set(el, { opacity: 0, visibility: "hidden" });
      }
    });
    return () => {
      swap.kill();
    };
  }, [isOpen]);

  const hidden = { opacity: 0, visibility: "hidden" } as const;

  return (
    <div className="pointer-events-none fixed inset-0" style={{ zIndex: 56 }}>
      <div ref={logoRef} style={hidden}>
        <Link
          href="/"
          aria-label="Go to home"
          className="pointer-events-auto absolute left-1/2 flex -translate-x-1/2 items-center justify-center"
          style={
            isHome && !isPhone
              ? { top: 20, width: "clamp(86px, 10.5vw, 144px)" }
              : {
                  top: SHELL_LOGO_TOP,
                  width: isPhone ? "auto" : SHELL_LOGO_WIDTH,
                  height: SHELL_LOGO_HEIGHT,
                }
          }
          onClick={(event) => {
            if (lockRef.current) event.preventDefault();
            else closeAll();
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- animated brand logo */}
          <img
            src="/layers/goodeyelogo.gif"
            alt="Good Eye Club"
            className={
              isPhone
                ? "h-full w-auto max-w-none select-none"
                : "h-full w-full select-none object-contain"
            }
          />
        </Link>
      </div>
      <div ref={creditRef} style={hidden}>
        <StudyoCredit
          desktop={isHome ? "home" : "game"}
          className="pointer-events-auto"
        />
      </div>
    </div>
  );
}
