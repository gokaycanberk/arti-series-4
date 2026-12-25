"use client";

import gsap from "gsap";
import { useEffect, useRef, type RefObject } from "react";

import {
  HAT_ANGLE,
  HAT_SCALE,
  LOGO_RX,
  LOGO_RY,
  RINGS_W,
} from "./xmasIntroConfig";

interface Flake {
  x: number;
  y: number;
  /** Derinlik 0–1: büyük değer = yakın, iri, hızlı */
  z: number;
  phase: number;
  rot: number;
  spin: number;
  /** Logoya konabilir mi */
  lands: boolean;
  /** Son karede logonun dışında mıydı */
  outside: boolean;
}

const RIM_BINS = 80;
const RIM_MAX = 16;
const FLOOR_CELL = 12;
const FLOOR_MAX = 64;
const MAX_SETTLED = 1100;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * Kar katmanı — logonun konumunu GSAP'ten okur, animasyona karışmaz.
 * Kar logoya ve zemine birikir; logo hareket edince üstündeki kar dökülür.
 * Logo verilmezse yalnızca zemine yağar (sonuç ekranı).
 */
export default function XmasSnow({
  logoRef,
  rimRef,
}: {
  logoRef?: RefObject<HTMLDivElement | null>;
  /** Halkaların o anki toplam kalınlığı (XmasLogo yazar) */
  rimRef?: RefObject<number>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const logo = logoRef?.current ?? null;
    const g = canvas?.getContext("2d");
    if (!canvas || !g || (logoRef && !logo)) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const hat = logo?.querySelector("[data-xmas-hat]");
    let W = 1;
    let H = 1;
    let sizeScale = 1;
    let flakes: Flake[] = [];
    let onFloor: Flake[] = [];
    /** x/y elips yarıçapına oranla — halkalar açılıp kapanırken kenarda kalır */
    let onLogo: Flake[] = [];
    let rim: number[] = [];
    let floor: number[] = [];
    let wind = 0;
    let pointer = 0;
    let movedAt: number | null = null;
    let prevPose = "";
    let prevAngle: number | null = null;

    const makeFlake = (y: number): Flake => ({
      x: rnd(-60, W + 60),
      y,
      z: Math.random(),
      phase: rnd(0, 6.3),
      rot: rnd(0, 6.3),
      spin: rnd(-0.7, 0.7),
      lands: Math.random() < 0.6,
      outside: true,
    });
    const radius = (f: Flake) => (4 + f.z ** 2 * 13) * sizeScale;

    const rimWidth = () => rimRef?.current ?? RINGS_W;
    const readPose = (el: HTMLDivElement) => ({
      x: W / 2,
      y: H / 2 + Number(gsap.getProperty(el, "y")),
      k:
        (el.clientWidth / (LOGO_RX * 2)) *
        Number(gsap.getProperty(el, "scaleX")),
      angle: (Number(gsap.getProperty(el, "rotation")) * Math.PI) / 180,
      rx: LOGO_RX - RINGS_W + rimWidth(),
      ry: LOGO_RY - RINGS_W + rimWidth(),
    });

    /** Logodaki karın ekran konumu */
    const toScreen = (f: Flake, pose: ReturnType<typeof readPose>) => {
      const u = f.x * pose.rx * pose.k;
      const v = f.y * pose.ry * pose.k;
      const cos = Math.cos(pose.angle);
      const sin = Math.sin(pose.angle);
      return {
        x: pose.x + u * cos - v * sin,
        y: pose.y + u * sin + v * cos,
      };
    };

    const reset = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth || 1;
      H = canvas.clientHeight || 1;
      sizeScale = Math.max(
        0.65,
        Math.min(1.2, Math.min(W / 1440, H / 900) * 1.1),
      );
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.floor(Math.min(230, 60 + (W * H) / 8000));
      flakes = Array.from({ length: count }, () => makeFlake(rnd(-H * 0.2, H)));
      onFloor = [];
      onLogo = [];
      rim = Array<number>(RIM_BINS).fill(0);
      floor = Array<number>(Math.floor(W / FLOOR_CELL) + 2).fill(0);
    };

    const step = (dt: number, time: number) => {
      const pose = logo ? readPose(logo) : null;
      const key = pose
        ? `${pose.y.toFixed(2)}|${pose.k.toFixed(4)}|${pose.angle.toFixed(4)}`
        : "";
      const still = key === prevPose;
      const moving = prevPose !== "" && !still;
      prevPose = key;
      // Boyut değişimi (resize) sayılmaz; yalnızca açılış dönüşü şapkayı sallar
      if (pose) {
        if (prevAngle !== null && prevAngle !== pose.angle) movedAt ??= time;
        prevAngle = pose.angle;
      }

      // Logo kıpırdadı: üstündeki kar silkelenir, şapka sallanır
      if (pose && moving) {
        for (const f of onLogo) {
          flakes.push({
            ...f,
            ...toScreen(f, pose),
            lands: false,
          });
        }
        onLogo = [];
        rim.fill(0);
      }
      if (hat && movedAt !== null) {
        const t = Math.max(0, time - movedAt - 0.35);
        const swing = -20 * Math.exp(-2.4 * t) * Math.sin(9 * t);
        hat.setAttribute("transform", `rotate(${swing})`);
      }

      wind += (pointer * 40 - wind) * dt;
      const cos = pose ? Math.cos(pose.angle) : 1;
      const sin = pose ? Math.sin(pose.angle) : 0;

      flakes.forEach((f, i) => {
        f.y += (28 + f.z * 62) * dt;
        f.x +=
          (Math.sin(time * 0.8 + f.phase) * 22 + wind * (0.4 + f.z)) * dt;
        f.rot += f.spin * dt;

        if (pose && f.lands && still) {
          const dx = (f.x - pose.x) / pose.k;
          const dy = (f.y - pose.y) / pose.k;
          const u = dx * cos + dy * sin;
          const v = dy * cos - dx * sin;
          const a = Math.atan2(v / pose.ry, u / pose.rx);
          const bin = Math.floor(
            ((a + Math.PI) / (2 * Math.PI)) * (RIM_BINS - 1),
          );
          const pile = rim[bin] ?? 0;
          const inside =
            (u / (pose.rx + pile)) ** 2 + (v / (pose.ry + pile)) ** 2 < 1;
          const nearHat = 
            Math.hypot(
              u - pose.rx * Math.cos(HAT_ANGLE),
              v - pose.ry * Math.sin(HAT_ANGLE),
            ) <
            100 * HAT_SCALE;
          if (
            inside &&
            f.outside &&
            a < -0.35 &&
            a > -2.9 &&
            !nearHat &&
            pile < RIM_MAX
          ) {
            rim[bin] = pile + 1.6;
            onLogo.push({ ...f, x: u / pose.rx, y: v / pose.ry });
            flakes[i] = makeFlake(-20);
            return;
          }
          f.outside = !inside;
        }

        const q = Math.max(
          0,
          Math.min(floor.length - 1, Math.floor(f.x / FLOOR_CELL)),
        );
        const height = floor[q] ?? 0;
        if (f.y > H - height) {
          if (height < FLOOR_MAX && onFloor.length < MAX_SETTLED) {
            const next = height + radius(f) * 0.35;
            floor[q] = next;
            onFloor.push({ ...f });
            for (const j of [q - 1, q + 1]) {
              const side = floor[j];
              if (side !== undefined && side < next) {
                floor[j] = side + (next - side) * 0.4;
              }
            }
          }
          flakes[i] = makeFlake(-20);
        }
        if (f.x < -70) f.x = W + 60;
        if (f.x > W + 70) f.x = -60;
      });
    };

    /** Düz artı + 45° dönmüş küçük artı */
    const drawFlake = (f: Flake, x: number, y: number, r: number) => {
      const arm = (q: number) => {
        g.moveTo(-q, 0);
        g.lineTo(q, 0);
        g.moveTo(0, -q);
        g.lineTo(0, q);
      };
      g.save();
      g.translate(x, y);
      g.rotate(f.rot);
      g.lineWidth = Math.max(1, r * 0.24);
      g.beginPath();
      arm(r);
      g.rotate(Math.PI / 4);
      arm(r * 0.76);
      g.stroke();
      g.restore();
    };

    const draw = () => {
      const pose = logo ? readPose(logo) : null;
      g.clearRect(0, 0, W, H);
      g.strokeStyle = "#fff";
      if (pose) {
        for (const f of onLogo) {
          const at = toScreen(f, pose);
          drawFlake(f, at.x, at.y, Math.min(radius(f), 9));
        }
      }
      for (const f of onFloor) drawFlake(f, f.x, f.y, radius(f));
      for (const f of flakes) drawFlake(f, f.x, f.y, radius(f));
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer = (e.clientX / window.innerWidth) * 2 - 1;
    };

    // İlk ölçüm dahil her boyut değişiminde kar yeniden kurulur
    const observer = new ResizeObserver(() => {
      reset();
      draw();
    });
    observer.observe(canvas);
    window.addEventListener("pointermove", onPointerMove);

    let raf = 0;
    const start = performance.now();
    let last = start;
    const loop = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      step(dt, (now - start) / 1000);
      draw();
      raf = requestAnimationFrame(loop);
    };
    if (!reduced) raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, [logoRef, rimRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 z-30 h-full w-full"
    />
  );
}
