"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

import { MENU_BAR_INK_VAR, MENU_INK } from "@/components/site-menu/constants";
import { isMuted, onMuteChange, setMuted } from "@/lib/sound";

/** Sol altta ses aç/kapa — imzayla aynı hizada; ana sayfada görünmez */
export function SoundToggle() {
  const muted = useSyncExternalStore(onMuteChange, isMuted, () => false);
  if (usePathname() === "/") return null;

  return (
    <button
      // Ses dosyası bu kimliğe basılınca kendi buton sesini çalmaz
      id="gec-sound-ui"
      type="button"
      aria-label={muted ? "Unmute sound" : "Mute sound"}
      onClick={() => setMuted(!muted)}
      // Görünen simge kenar hizasında; dokunma alanı 12px daha geniş
      className="fixed bottom-[11px] left-[calc(var(--side-inset)-12px)] z-[65] cursor-pointer border-0 bg-transparent p-3 md:bottom-1"
      style={{ color: `var(${MENU_BAR_INK_VAR}, ${MENU_INK})` }}
    >
      <svg
        viewBox="0 0 26.26 22.23"
        fill="currentColor"
        className="block h-auto w-5 md:w-[26px]"
        aria-hidden
      >
        {muted ? (
          <>
            <path d="M18.51,11.47l-3.71-3.6,2.02-1.96,3.71,3.6,3.71-3.6,2.02,1.96-3.71,3.6,3.71,3.6-2.02,1.96-3.71-3.6-3.71,3.6-2.02-1.96,3.71-3.6Z" />
            <path d="M0,6.95h5.74L12.91,0v22.23l-7.17-6.95H0V6.95Z" />
          </>
        ) : (
          <>
            <polygon points="12.9 0 12.9 22.23 5.73 15.28 0 15.28 0 6.94 5.73 6.94 12.9 0" />
            <path d="M17.55,16.96l-1.69-1.75.88-.85c.94-.91,1.46-2.19,1.46-3.61s-.52-2.7-1.46-3.6l-.88-.85,1.69-1.75.88.85c1.42,1.37,2.2,3.27,2.2,5.36s-.78,3.99-2.2,5.37l-.88.85Z" />
            <path d="M21.82,19.75l-1.65-1.79.9-.83c1.75-1.61,2.76-3.94,2.76-6.38s-1-4.76-2.76-6.37l-.9-.83,1.65-1.79.9.83c2.25,2.07,3.54,5.05,3.54,8.17s-1.29,6.1-3.54,8.18l-.9.83Z" />
          </>
        )}
      </svg>
    </button>
  );
}
