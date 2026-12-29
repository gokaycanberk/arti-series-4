import { STUDIO_URL } from "@/components/StudioText";

interface StudyoCreditProps {
  /** Bilgisayardaki yeri — telefonda ana sayfada ortada, diğerlerinde sağda */
  desktop?: "home" | "game";
  /** Siyah zemin üstünde */
  light?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const DESKTOP_CLASS = {
  home: "md:bottom-6 md:right-6",
  game: "md:bottom-4 md:right-[var(--side-inset)]",
} as const;

/** İç sayfalarda sol altta ses düğmesi var, imza sağ kenara yaslanır */
const PHONE_CLASS = {
  home: "left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0",
  inner: "right-[var(--side-inset)]",
} as const;

/** created by +Stüdyo — telefonda tek satır, bilgisayarda sağ altta iki satır */
export function StudyoCredit({
  desktop = "game",
  light = false,
  className = "",
  style,
}: StudyoCreditProps) {
  return (
    <div
      className={`fixed bottom-6 z-60 flex items-center gap-1.5 whitespace-nowrap md:flex-col md:items-end md:gap-0.5 ${PHONE_CLASS[desktop === "home" ? "home" : "inner"]} ${DESKTOP_CLASS[desktop]} ${className}`}
      style={style}
    >
      <span className="font-planc text-[10px] font-[450] text-[#999] md:text-[9px]">created by</span>
      <a
        href={STUDIO_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="+Stüdyo"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.svg"
          alt="+Stüdyo"
          width={53}
          height={13}
          className={`h-auto w-[60px] md:w-[53px] ${light ? "invert" : ""}`}
        />
      </a>
    </div>
  );
}
