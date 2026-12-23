"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Check, Download, MonitorDown, MoreVertical, Plus, Share, Smartphone } from "lucide-react";
import { Modal } from "./ui/Modal";
import { LogoMark } from "./ui/Logo";
import { useToast } from "./ui/ToastProvider";

type GuideTab = "android" | "ios" | "desktop";

interface InstallContextValue {
  installed: boolean;
  canPrompt: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  requestInstall: () => Promise<void>;
  openGuide: (tab?: GuideTab) => void;
  guideOpen: boolean;
}

const InstallContext = createContext<InstallContextValue | null>(null);

function detectIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function detectAndroid(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android/i.test(navigator.userAgent);
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const standalone = window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone = Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return standalone || iosStandalone;
}

export function InstallProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideTab, setGuideTab] = useState<GuideTab>("android");
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);

  useEffect(() => {
    const ios = detectIOS();
    const android = detectAndroid();
    setIsIOS(ios);
    setIsAndroid(android);
    setInstalled(isStandalone());
    setDeferred(window.__deferredInstallPrompt ?? null);
    setGuideTab(ios ? "ios" : android ? "android" : "desktop");

    const onReady = () => setDeferred(window.__deferredInstallPrompt ?? null);
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
      window.__deferredInstallPrompt = null;
      toast("DailyWin දැන් ඔබේ උපාංගයේ install වෙලා! 🎉", { kind: "celebrate" });
    };
    const onPromptUsed = () => setDeferred(null);
    const onOpenGuide = () => setGuideOpen(true);
    window.addEventListener("dailywin-install-ready", onReady);
    window.addEventListener("dailywin-installed", onInstalled);
    window.addEventListener("dailywin-install-used", onPromptUsed);
    window.addEventListener("dailywin-open-install", onOpenGuide);

    let media: MediaQueryList | null = null;
    const onMedia = (e: MediaQueryListEvent) => {
      if (e.matches) setInstalled(true);
    };
    try {
      media = window.matchMedia("(display-mode: standalone)");
      media.addEventListener("change", onMedia);
    } catch {
      media = null;
    }

    return () => {
      window.removeEventListener("dailywin-install-ready", onReady);
      window.removeEventListener("dailywin-installed", onInstalled);
      window.removeEventListener("dailywin-install-used", onPromptUsed);
      window.removeEventListener("dailywin-open-install", onOpenGuide);
      media?.removeEventListener("change", onMedia);
    };
  }, [toast]);

  const openGuide = useCallback((tab?: GuideTab) => {
    if (tab) setGuideTab(tab);
    setGuideOpen(true);
  }, []);

  const requestInstall = useCallback(async () => {
    if (installed) {
      toast("DailyWin දැනටමත් මේ උපාංගයේ install කරලා තියෙනවා. 🎉", { kind: "info" });
      return;
    }
    const evt = deferred ?? window.__deferredInstallPrompt ?? null;
    if (evt && !isIOS) {
      try {
        await evt.prompt();
        const choice = await evt.userChoice;
        window.__deferredInstallPrompt = null;
        setDeferred(null);
        window.dispatchEvent(new Event("dailywin-install-used"));
        if (choice.outcome === "accepted") {
          toast("DailyWin install වෙනවා… Home screen එකේ බලන්න! 📲", { kind: "celebrate" });
        }
      } catch {
        openGuide();
      }
      return;
    }
    openGuide();
  }, [deferred, installed, isIOS, openGuide, toast]);

  const value = useMemo<InstallContextValue>(
    () => ({
      installed,
      canPrompt: Boolean(deferred),
      isIOS,
      isAndroid,
      requestInstall,
      openGuide,
      guideOpen,
    }),
    [installed, deferred, isIOS, isAndroid, requestInstall, openGuide, guideOpen],
  );

  return (
    <InstallContext.Provider value={value}>
      {children}
      <InstallGuide open={guideOpen} tab={guideTab} setTab={setGuideTab} onClose={() => setGuideOpen(false)} installed={installed} isIOS={isIOS} isAndroid={isAndroid} onNativePrompt={requestInstall} />
    </InstallContext.Provider>
  );
}

export function useInstall(): InstallContextValue {
  const ctx = useContext(InstallContext);
  if (!ctx) throw new Error("useInstall must be used inside InstallProvider");
  return ctx;
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[0.72rem] font-extrabold text-brand">
        {n}
      </span>
      <span className="text-[0.9rem] leading-relaxed text-ink">{children}</span>
    </li>
  );
}

function KeyCap({ children }: { children: React.ReactNode }) {
  return (
    <span className="mx-0.5 inline-flex items-center gap-1 rounded-lg border border-line bg-surface-2 px-2 py-0.5 font-semibold text-ink shadow-[0_1px_0_var(--line)]">
      {children}
    </span>
  );
}

function InstallGuide({
  open,
  tab,
  setTab,
  onClose,
  installed,
  isIOS,
  isAndroid,
  onNativePrompt,
}: {
  open: boolean;
  tab: GuideTab;
  setTab: (t: GuideTab) => void;
  onClose: () => void;
  installed: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  onNativePrompt: () => Promise<void>;
}) {
  const [promptAvailable, setPromptAvailable] = React.useState(false);
  React.useEffect(() => {
    if (!open) return;
    setPromptAvailable(Boolean(window.__deferredInstallPrompt));
  }, [open]);

  const tabs: { id: GuideTab; label: string; icon: React.ReactNode }[] = [
    { id: "android", label: "Android", icon: <Smartphone size={15} /> },
    { id: "ios", label: "iPhone", icon: <Share size={15} /> },
    { id: "desktop", label: "Computer", icon: <MonitorDown size={15} /> },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={installed ? "DailyWin install කරලා තියෙනවා 🎉" : "DailyWin phone එකට install කරගන්න"}
      eyebrow="Home screen එකෙන් එක තදකින් විවෘත කරන්න"
      size="md"
      footer={
        <div className="flex justify-end">
          <button type="button" className="btn btn-primary w-full sm:w-auto" onClick={onClose}>
            {installed ? "හරි" : "තේරුණා"}
          </button>
        </div>
      }
    >
      {installed ? (
        <div className="rounded-2xl bg-brand-soft p-4 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-white">
            <Check size={28} strokeWidth={2.6} />
          </div>
          <p className="text-[0.92rem] leading-relaxed text-ink">
            ඔබ දැන් DailyWin home screen එකෙන්, offline වුණත් පාවිච්චි කරන්න පුළුවන්. දිගටම ඔබේ දවසේ රිද්මය රැකගන්න!
          </p>
        </div>
      ) : (
        <>
          <div className="mb-4 flex items-center gap-3 rounded-2xl bg-surface-2 p-3.5">
            <LogoMark size={48} />
            <div className="min-w-0">
              <div className="font-display text-[0.98rem] font-extrabold text-ink">DailyWin — දවසේ රිද්මය</div>
              <div className="mt-0.5 text-[0.78rem] leading-relaxed text-muted">
                Install කළාම browser tab එකක් නැතුව, සැබෑ app එකක් වගේ වේලාවට මතක් කිරීම් ලැබෙනවා.
              </div>
            </div>
          </div>

          <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-surface-2 p-1.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[0.8rem] font-bold transition ${
                  tab === t.id ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>

          {tab === "android" ? (
            <div>
              {promptAvailable ? (
                <button
                  type="button"
                  className="btn btn-primary mb-4 w-full"
                  onClick={() => void onNativePrompt()}
                >
                  <Download size={17} />
                  දැන්ම Install කරන්න
                </button>
              ) : null}
              <ol className="space-y-3.5">
                <Step n={1}>
                  Chrome browser එකෙන් මේ page එක open කරලා, උඩ දකුණේ <MoreVertical size={15} className="inline -mt-0.5" /> (menu) එක tap කරන්න.
                </Step>
                <Step n={2}>
                  <KeyCap>Install app</KeyCap> හෝ <KeyCap>Add to Home screen</KeyCap> තෝරන්න.
                </Step>
                <Step n={3}>
                  <KeyCap>Install</KeyCap> tap කරන්න. ඊට පස්සේ Home screen එකේ DailyWin icon එකෙන් ඇරගන්න.
                </Step>
              </ol>
            </div>
          ) : null}

          {tab === "ios" ? (
            <div>
              <ol className="space-y-3.5">
                <Step n={1}>
                  මේ page එක <strong>Safari</strong> browser එකෙන් open කරන්න. (iPhone නම් Safari වලින්ම install කරන එක ලේසියි.)
                </Step>
                <Step n={2}>
                  පහළ තියෙන <Share size={15} className="inline -mx-0.5 -mt-0.5" /> <KeyCap>Share</KeyCap> button එක tap කරන්න.
                </Step>
                <Step n={3}>
                  පහළට scroll කරලා <KeyCap>Add to Home Screen</KeyCap> තෝරන්න. උඩ <KeyCap>Add</KeyCap> tap කරන්න.
                </Step>
              </ol>
              <div className="mt-4 rounded-xl bg-accent-soft px-3.5 py-3 text-[0.8rem] leading-relaxed text-ink">
                <strong>සැ.යු:</strong> iPhone වල reminders සඳහා iOS 16.4 හෝ ඊට පසුව අවශ්‍ය වේ. Install කළ පසු Settings → DailyWin → Notifications වලින් දැනුම්දීම් සක්‍රීය කරන්න.
              </div>
            </div>
          ) : null}

          {tab === "desktop" ? (
            <div>
              {promptAvailable ? (
                <button
                  type="button"
                  className="btn btn-primary mb-4 w-full"
                  onClick={() => void onNativePrompt()}
                >
                  <Download size={17} />
                  දැන්ම Install කරන්න
                </button>
              ) : null}
              <ol className="space-y-3.5">
                <Step n={1}>
                  Chrome හෝ Edge browser එකේ address bar එකේ දකුණු පැත්තේ තියෙන install <Download size={15} className="inline -mt-0.5" /> icon එක click කරන්න. නැත්නම් menu (⋮) එක open කරන්න.
                </Step>
                <Step n={2}>
                  <KeyCap>Install DailyWin</KeyCap> හෝ <KeyCap>Apps → Install this site as an app</KeyCap> තෝරන්න.
                </Step>
                <Step n={3}>
                  <KeyCap>Install</KeyCap> click කරන්න. DailyWin තමන්ගේ window එකකින් විවෘත වේ.
                </Step>
              </ol>
            </div>
          ) : null}

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-line px-3.5 py-3 text-[0.78rem] leading-relaxed text-muted">
            <Plus size={15} className="mt-0.5 shrink-0" />
            <span>
              Install කරපු පසුත් ඔබේ කාර්යයන්, ඉලක්ක සහ චක්‍රය මේ උපාංගයේම ආරක්ෂිතව ගබඩා වෙනවා. {isIOS ? "iPhone එකේ Safari වලින් install කරන්න." : isAndroid ? "Android එකේ Chrome වලින් install කරන්න." : "Desktop Chrome හෝ Edge වලින් install කරන්න."}
            </span>
          </div>
        </>
      )}
    </Modal>
  );
}
