"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

// Bank-card proportions at 600 dpi, so it prints sharply.
const W = 2024;
const H = 1276;

interface Props {
  name: string;
  photo: string;
  rows: { label: string; value: string }[];
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous"; // the picture is on the storage domain; needed to export the canvas
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image failed to load"));
    img.src = src;
  });
}

/** Draws an image so it fills the box, keeping its proportions. */
function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

/** Largest font size that keeps the text on one line. */
function fit(ctx: CanvasRenderingContext2D, text: string, weight: number, family: string, size: number, width: number) {
  do ctx.font = `${weight} ${size}px ${family}`;
  while (ctx.measureText(text).width > width && (size -= 2) > 28);
}

async function draw(canvas: HTMLCanvasElement, { name, photo, rows }: Props) {
  const css = getComputedStyle(document.body);
  const sans = css.getPropertyValue("--font-jakarta") || "sans-serif";
  const serif = css.getPropertyValue("--font-fraunces") || "serif";
  // Only the web font itself: its generated fallback needs a system font that
  // phones may lack, and that must not stop the card.
  const font = (weight: number, family: string, text?: string) =>
    document.fonts.load(`${weight} 48px ${family.split(",")[0]}`, text).catch(() => []);
  const [picture, logo] = await Promise.all([
    loadImage(photo),
    loadImage("/aror-logo.jpg"),
    font(600, serif, name),
    font(600, sans),
    font(700, sans),
  ]);
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = "#fffdf8";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#7a1f2b";
  ctx.fillRect(0, 0, W, 320);
  ctx.fillRect(0, H - 90, W, 90);
  ctx.fillStyle = "#d4a94a";
  ctx.fillRect(0, 320, W, 12);
  ctx.fillRect(0, H - 102, W, 12);

  // Faint arches, echoing the heritage theme.
  ctx.save();
  ctx.strokeStyle = "rgba(122,31,43,0.06)";
  ctx.lineWidth = 16;
  for (let r = 120; r <= 720; r += 100) {
    ctx.beginPath();
    ctx.arc(W - 120, H - 102, r, Math.PI, 2 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(200, 160, 108, 0, 2 * Math.PI);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.clip();
  cover(ctx, logo, 92, 52, 216, 216);
  ctx.restore();

  ctx.fillStyle = "#ffffff";
  ctx.font = `600 104px ${serif}`;
  ctx.fillText("Aror University", 350, 158);
  ctx.fillStyle = "#f0d9a0";
  ctx.font = `600 38px ${sans}`;
  ctx.fillText("Art, Architecture, Design & Heritage, Sukkur", 354, 226);

  const px = 110;
  const py = 412;
  const pw = 520;
  const ph = 660;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px - 12, py - 12, pw + 24, ph + 24, 52);
  ctx.fillStyle = "#d4a94a";
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 42);
  ctx.clip();
  ctx.fillStyle = "#efe7d8";
  ctx.fillRect(px, py, pw, ph);
  cover(ctx, picture, px, py, pw, ph);
  ctx.restore();

  const tx = 730;
  const tw = W - tx - 110;
  ctx.fillStyle = "#252525";
  fit(ctx, name, 600, serif, 108, tw);
  ctx.fillText(name, tx, 506);

  let y = 620;
  for (const { label, value } of rows) {
    ctx.fillStyle = "#6b6459";
    ctx.font = `600 34px ${sans}`;
    ctx.fillText(label, tx, y);
    ctx.fillStyle = "#252525";
    fit(ctx, value, 700, sans, 50, tw);
    ctx.fillText(value, tx, y + 58);
    y += 124;
  }

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = `700 46px ${sans}`;
  ctx.fillText("Alumni Card", W / 2, H - 29);
  ctx.textAlign = "left";
}

export function AlumniCard({ name, photo, rows }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify({ name, photo, rows });

  useEffect(() => {
    let current = true;
    // Drawn off screen first, so a slow earlier drawing can never overwrite a newer one.
    const buffer = document.createElement("canvas");
    draw(buffer, JSON.parse(key) as Props).then(
      () => {
        const canvas = ref.current;
        if (!current || !canvas) return;
        canvas.width = W;
        canvas.height = H;
        canvas.getContext("2d")!.drawImage(buffer, 0, 0);
        setState("ready");
      },
      () => current && setState("error"),
    );
    return () => {
      current = false;
    };
  }, [key, attempt]);

  function download() {
    ref.current?.toBlob((blob) => {
      if (!blob) return void toast.error("Could not create the image. Please try again.");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `alumni-card-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "aror"}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast.success("Alumni card downloaded.");
    }, "image/png");
  }

  return (
    <div className="space-y-5">
      <div className="relative">
        <canvas
          ref={ref}
          width={W}
          height={H}
          role="img"
          aria-label={`Alumni card of ${name}. ${rows.map((r) => `${r.label}: ${r.value}`).join(", ")}`}
          className="h-auto w-full rounded-2xl border border-border/70 bg-card shadow-lift"
        />
        {state === "loading" && <Loader2 className="absolute inset-0 m-auto size-8 animate-spin text-primary" />}
        {state === "error" && (
          <div className="absolute inset-0 grid place-content-center gap-3 text-center text-sm" role="alert">
            <p>Your picture could not be loaded.</p>
            <Button
              variant="outline"
              onClick={() => {
                setState("loading");
                setAttempt((n) => n + 1);
              }}
            >
              Try again
            </Button>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Something wrong? Change your picture in Edit profile, or ask an admin to correct your record.</p>
        <Button size="lg" onClick={download} disabled={state !== "ready"}>
          <Download /> Download card
        </Button>
      </div>
    </div>
  );
}
