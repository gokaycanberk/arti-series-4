import { useEffect, useSyncExternalStore } from "react";

import {
  ALWAYS_TEST,
  isTestMode,
  onTestModeChange,
  unlockTestMode,
} from "@/lib/testMode";

const PANEL_HASH = "#panel";

/** Test modu açık mı; adresin sonunda #panel varsa şifre sorar */
export function useTestMode(): boolean {
  useEffect(() => {
    const ask = async () => {
      if (window.location.hash !== PANEL_HASH) return;
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
      if (isTestMode()) return;
      const key = window.prompt("Şifre");
      if (key && !(await unlockTestMode(key))) window.alert("Şifre yanlış");
    };
    void ask();
    window.addEventListener("hashchange", ask);
    return () => window.removeEventListener("hashchange", ask);
  }, []);

  return useSyncExternalStore(onTestModeChange, isTestMode, () => ALWAYS_TEST);
}
