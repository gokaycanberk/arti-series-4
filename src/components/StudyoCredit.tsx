interface StudyoCreditProps {
  /** Bilgisayardaki yeri — telefonda her sayfada altta, ortada */
  desktop?: "home" | "game" | "hidden";
  /** Siyah zemin üstünde */
  light?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const DESKTOP_CLASS = {
  home: "md:bottom-6 md:right-6",
  game: "md:bottom-4 md:right-[var(--side-inset)]",
  hidden: "md:hidden",
} as const;

/** created by +Stüdyo — telefonda tek satır ortada, bilgisayarda sağ altta iki satır */
export function StudyoCredit({
  desktop = "game",
  light = false,
  className = "",
  style,
}: StudyoCreditProps) {
  return (
    <div
      className={`fixed bottom-6 left-1/2 z-60 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap md:left-auto md:translate-x-0 md:flex-col md:items-end md:gap-0.5 ${DESKTOP_CLASS[desktop]} ${className}`}
      style={style}
    >
      <span className="text-[9px] text-[#999]">created by</span>
      <a
        href="https://studyo.co"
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
          className={light ? "invert" : undefined}
        />
      </a>
    </div>
  );
}
