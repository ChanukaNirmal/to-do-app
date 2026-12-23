type ConfettiFn = (options?: Record<string, unknown>) => Promise<unknown> | null;

let confettiPromise: Promise<ConfettiFn> | null = null;

function resolveConfetti(mod: unknown): ConfettiFn {
  // Bundlers expose canvas-confetti as either the function itself or `{ default: fn }`.
  const first = (mod as { default?: unknown } | null)?.default ?? mod;
  if (typeof first === "function") return first as ConfettiFn;
  const second = (first as { default?: unknown } | null)?.default;
  if (typeof second === "function") return second as ConfettiFn;
  throw new Error("canvas-confetti is unavailable");
}

async function getConfetti(): Promise<ConfettiFn> {
  if (!confettiPromise) {
    confettiPromise = import("canvas-confetti").then(resolveConfetti);
  }
  return confettiPromise;
}

function reducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export async function celebrate(kind: "target" | "success" | "small" = "target"): Promise<void> {
  if (reducedMotion()) return;
  try {
    const confetti = await getConfetti();
    const colors = ["#1e6b57", "#56c29e", "#ffb45e", "#ffffff", "#f4d06f", "#ee9149"];
    if (kind === "small") {
      confetti({ particleCount: 36, spread: 55, startVelocity: 26, origin: { x: 0.5, y: 0.35 }, colors, scalar: 0.8, disableForReducedMotion: true });
      return;
    }
    if (kind === "success") {
      confetti({ particleCount: 90, spread: 80, startVelocity: 42, origin: { x: 0.5, y: 0.45 }, colors, disableForReducedMotion: true });
      window.setTimeout(() => {
        confetti({ particleCount: 60, angle: 60, spread: 65, origin: { x: 0.05, y: 0.65 }, colors, disableForReducedMotion: true });
        confetti({ particleCount: 60, angle: 120, spread: 65, origin: { x: 0.95, y: 0.65 }, colors, disableForReducedMotion: true });
      }, 180);
      return;
    }
    confetti({ particleCount: 70, spread: 72, startVelocity: 38, origin: { x: 0.5, y: 0.4 }, colors, disableForReducedMotion: true });
    window.setTimeout(() => {
      confetti({ particleCount: 45, angle: 65, spread: 58, origin: { x: 0.12, y: 0.7 }, colors, disableForReducedMotion: true });
      confetti({ particleCount: 45, angle: 115, spread: 58, origin: { x: 0.88, y: 0.7 }, colors, disableForReducedMotion: true });
    }, 160);
  } catch {
    // Celebrations are best-effort only.
  }
}
