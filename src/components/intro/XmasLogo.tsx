"use client";

import gsap from "gsap";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type Ref,
  type RefObject,
} from "react";

import {
  EYE_CLOSE,
  EYE_OPEN,
  EYES,
  HAT_ANGLE,
  HAT_LEAN,
  HAT_SCALE,
  LOGO_RX,
  LOGO_RY,
  LOGO_TEXT,
  LOOK_MOVE,
  LOOP_DURATION,
  RING_CLOSE,
  RING_CLOSE_STAGGER,
  RING_CLOSE_START,
  RING_COLORS,
  RING_GROW,
  RING_STAGGER,
  RING_START,
  RING_STEP,
  RING_WAVES,
  RINGS_W,
} from "./xmasIntroConfig";
import "./xmasIntro.css";

function Iris({ color }: { color: string }) {
  return (
    <g data-iris>
      <circle r="14" fill={color} />
      <path d="M-8 0H8M0-8V8" stroke="#000" strokeWidth="3" />
    </g>
  );
}

/** Metni gerçek harf sınırlarına göre ortala; `sample` harfi verilen yüksekliğe oturur */
function fitText(
  node: SVGTextElement,
  pen: CanvasRenderingContext2D,
  sample: string,
  height: number,
  y: number,
) {
  const c = getComputedStyle(node);
  pen.font = `${c.fontStyle} ${c.fontWeight} 100px ${c.fontFamily}`;
  const m = pen.measureText(node.textContent ?? "");
  const size = (100 * height) / pen.measureText(sample).actualBoundingBoxAscent;
  const left = m.actualBoundingBoxLeft;
  const width = left + m.actualBoundingBoxRight;
  node.setAttribute("font-size", String(size));
  node.setAttribute("x", String(((left - width / 2) * size) / 100));
  node.setAttribute("y", String(y));
}

interface XmasLogoProps {
  id?: string;
  ref: Ref<HTMLDivElement>;
  /** Halkaların o anki toplam kalınlığı — kar katmanı okur */
  rimRef: RefObject<number>;
  className?: string;
  style?: CSSProperties;
}

/** Noel şapkalı Good Eye Club logosu — konum/ölçek/dönüşü dışarıdaki GSAP yönetir */
export default function XmasLogo({
  id,
  ref,
  rimRef,
  className,
  style,
}: XmasLogoProps) {
  const bodyRef = useRef<SVGGElement>(null);
  const goodRef = useRef<SVGTextElement>(null);
  const clubRef = useRef<SVGTextElement>(null);

  // Yazı yerleşimi — fontlar inince tekrar ölçülür
  useEffect(() => {
    const good = goodRef.current;
    const club = clubRef.current;
    const pen = document.createElement("canvas").getContext("2d");
    if (!good || !club || !pen) return;

    let cancelled = false;
    const layout = () => {
      if (cancelled) return;
      const top = LOGO_TEXT.offset - LOGO_TEXT.height / 2;
      const room = LOGO_TEXT.height - LOGO_TEXT.gap;
      const goodH = (room * LOGO_TEXT.good) / 100;
      fitText(good, pen, "E", goodH, top + goodH);
      fitText(club, pen, "l", room - goodH, top + LOGO_TEXT.height);
    };
    layout();
    Promise.all(
      [good, club].map((node) => {
        const c = getComputedStyle(node);
        return document.fonts.load(
          `${c.fontStyle} ${c.fontWeight} 40px ${c.fontFamily}`,
          node.textContent ?? "",
        );
      }),
    ).then(layout, layout);
    return () => {
      cancelled = true;
    };
  }, []);

  // Logo döngüsü: halkalar büyür, gözler açılır ve bakınır, hepsi kapanır
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const rings = body.querySelectorAll("[data-ring]");
    const eyes = body.querySelectorAll("[data-eye]");
    const hat = body.querySelector("[data-hat-anchor]");
    const widths = RING_WAVES.map(() => ({ w: 0 }));

    const render = () => {
      let rim = 0;
      widths.forEach(({ w }, i) => {
        rim = Math.max(rim, w);
        rings[i]?.setAttribute("rx", String(LOGO_RX - RINGS_W + w));
        rings[i]?.setAttribute("ry", String(LOGO_RY - RINGS_W + w));
      });
      rimRef.current = rim;
      const x = (LOGO_RX - RINGS_W + rim) * Math.cos(HAT_ANGLE);
      const y = (LOGO_RY - RINGS_W + rim) * Math.sin(HAT_ANGLE);
      hat?.setAttribute(
        "transform",
        `translate(${x} ${y}) rotate(${HAT_LEAN}) scale(${HAT_SCALE})`,
      );
    };

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ repeat: -1, onUpdate: render });

      RING_WAVES.forEach(({ slot }, i) => {
        const ring = widths[i]!;
        tl.to(
          ring,
          {
            w: RINGS_W - slot * RING_STEP,
            duration: RING_GROW,
            ease: "expo.out",
          },
          RING_START + i * RING_STAGGER,
        );
        tl.to(
          ring,
          { w: 0, duration: RING_CLOSE, ease: "expo.inOut", overwrite: false },
          RING_CLOSE_START - slot * RING_CLOSE_STAGGER,
        );
      });

      EYES.forEach((eye, i) => {
        const lid = eyes[i];
        const iris = lid?.querySelector("[data-iris]");
        if (!lid || !iris) return;
        gsap.set(lid, { scaleY: 0, svgOrigin: "0 0" });
        tl.to(
          lid,
          { scaleY: 1, duration: EYE_OPEN, ease: "expo.out" },
          eye.open,
        );
        tl.to(
          lid,
          { scaleY: 0, duration: EYE_CLOSE, ease: "expo.in" },
          eye.closed - EYE_CLOSE,
        );
        for (const [at, x, y] of eye.looks) {
          tl.to(
            iris,
            { x, y, duration: LOOK_MOVE, ease: "expo.inOut" },
            at - LOOK_MOVE / 2,
          );
        }
      });

      tl.set({}, {}, LOOP_DURATION);

      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        tl.pause(1.3);
      }
    }, body);
    render();

    return () => ctx.revert();
  }, [rimRef]);

  return (
    // GSAP yüzdelik ortalamayı (xPercent) kök svg'de uygulamaz — div sarmalayıcı şart
    <div ref={ref} id={id} className={className} style={style}>
      <svg
        className="block h-full w-full overflow-visible"
        viewBox={`${-LOGO_RX} ${-LOGO_RY} ${LOGO_RX * 2} ${LOGO_RY * 2}`}
        role="img"
        aria-label="Good Eye Club"
      >
        <g ref={bodyRef}>
          {RING_WAVES.map(({ color }, i) => (
            <ellipse
              key={i}
              data-ring
              rx={LOGO_RX - RINGS_W}
              ry={LOGO_RY - RINGS_W}
              fill={RING_COLORS[color]}
              stroke="#000"
              strokeWidth=".6"
            />
          ))}
          <ellipse
            rx={LOGO_RX - RINGS_W}
            ry={LOGO_RY - RINGS_W}
            fill="#e4e4e4"
            stroke="#000"
            strokeWidth=".6"
          />
          <text ref={goodRef} className="xmas-logo-good">
            GOOD EYE
          </text>
          <text ref={clubRef} className="xmas-logo-club">
            Club
          </text>

          {EYES.map((eye, i) => (
            <g key={i} transform={`translate(${eye.x} ${eye.y})`}>
              <g data-eye>
                <clipPath id={`xmas-eye-${i}`}>
                  <ellipse rx="25" ry="14" />
                </clipPath>
                <ellipse
                  rx="25"
                  ry="14"
                  fill="#fff"
                  stroke="#000"
                  strokeWidth=".8"
                />
                <g clipPath={`url(#xmas-eye-${i})`}>
                  <Iris color={eye.color} />
                </g>
              </g>
            </g>
          ))}

          <g
            data-hat-anchor
          >
            <g data-xmas-hat stroke="#000" strokeWidth="1.5">
              <path
                d="M-66-10C-62-92-22-158 44-158C98-158 134-118 136-62C116-92 90-104 64-96C70-66 68-38 66-10Z"
                fill="#ff3355"
              />
              <path d="M64-96C54-112 40-120 24-122" fill="none" />
              <rect x="-82" y="-24" width="164" height="38" rx="19" fill="#fff" />
              <g transform="translate(136 -46)">
                <circle r="25" fill="#fff" />
                <Iris color="#4590ff" />
              </g>
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
