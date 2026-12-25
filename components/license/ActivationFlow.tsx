"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  BellRing,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Brand } from "@/components/ui/Logo";
import { useToast } from "@/components/ui/ToastProvider";
import { copyText } from "@/lib/clipboard";
import { celebrate } from "@/lib/celebrate";
import { formatDateTime } from "@/lib/dates";
import type { EntitlementInfo } from "@/lib/types";
import type { UseLicenseResult } from "@/lib/useLicense";

export const RELOAD_NUMBERS = [
  { display: "0787386366", pretty: "078 738 6366", wa: "94787386366" },
  { display: "0718950143", pretty: "071 895 0143", wa: "94718950143" },
] as const;

export function buildWhatsAppMessage(requestKey: string): string {
  return [
    "ආයුබෝවන් DailyWin Admin! 👋",
    "මම DailyWin app එකේ නොමිලේ කාලය භාවිත කළා. දැන් දිගටම පාවිච්චි කරන්න ඕනේ.",
    "",
    "මගේ Request Key එක:",
    requestKey,
    "",
    "Rs 50 reload එකේ receipt / screenshot එකත් මේ එවන්නම්. කරුණාකර මට approval key එක ලබා දෙන්න. ස්තූතියි!",
  ].join("\n");
}

export function whatsAppUrl(waNumber: string, requestKey: string): string {
  return `https://wa.me/${waNumber}?text=${encodeURIComponent(buildWhatsAppMessage(requestKey))}`;
}

function entitlementLabel(ent: EntitlementInfo | null): string {
  if (!ent) return "";
  if (ent.lifetime) return "Lifetime ප්‍රවේශය";
  const plan = ent.planDays ? `දින ${ent.planDays}ක plan` : "සක්‍රීය plan";
  return ent.validUntil ? `${plan} · ${formatDateTime(ent.validUntil)} දක්වා` : plan;
}

function ActivationContent({
  license,
  variant,
  onClose,
  onActivated,
}: {
  license: UseLicenseResult;
  variant: "locked" | "modal";
  onClose?: () => void;
  onActivated?: () => void;
}) {
  const { toast } = useToast();
  const [approval, setApproval] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [justActivated, setJustActivated] = useState<EntitlementInfo | null>(null);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, []);

  const requestKey = license.requestKey;
  const lifetime = license.lifetime;
  const paidActive = license.paidActive;
  const trialActive = license.trialActive && !paidActive;

  let statusClass = "bg-brand-soft text-brand";
  let statusIcon: React.ReactNode = <BadgeCheck size={15} />;
  let statusText: string;
  if (paidActive && lifetime) {
    statusText = "Lifetime ප්‍රවේශය · කිසිදා අවසන් නොවේ";
  } else if (paidActive) {
    statusText = `සක්‍රීයයි · ${entitlementLabel(license.entitlement)}`;
  } else if (trialActive) {
    statusClass = "bg-accent-soft text-[var(--accent-strong)]";
    statusIcon = <Sparkles size={15} />;
    statusText = `නොමිලේ අත්දැකීම · තව දින ${license.trialDaysLeft}ක් ඉතිරියි${
      license.trialEndsAt ? ` · ${formatDateTime(license.trialEndsAt)} දක්වා` : ""
    }`;
  } else {
    statusClass = "bg-danger-soft text-danger";
    statusIcon = <Lock size={15} />;
    statusText = "නොමිලේ කාලය අවසන් · approval key එකක් අවශ්‍යයි";
  }

  async function handleCopy(text: string, tag: string, message: string) {
    if (!text) return;
    const ok = await copyText(text);
    if (ok) {
      setCopied(tag);
      window.setTimeout(() => setCopied((c) => (c === tag ? null : c)), 1800);
      toast(message, { kind: "success", duration: 2800 });
    } else {
      toast("Copy කරගන්න බැරි වුණා. අතින් තෝරලා copy කරන්න.", { kind: "info" });
    }
  }

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const raw = approval.trim();
    if (!raw) {
      setError("Approval key එක paste කරන්න.");
      return;
    }
    if (raw.length > 300) {
      setError("Approval key එක වැරදියි. නැවත පරීක්ෂා කරලා paste කරන්න.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const res = await license.activate(raw);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setApproval("");
    setJustActivated(res.entitlement);
    void celebrate("success");
    const ent = res.entitlement;
    const msg = ent.lifetime
      ? "Lifetime ප්‍රවේශය සක්‍රීයයි! DailyWin දැන් සදහටම ඔබේ. 🎉"
      : `DailyWin සක්‍රීයයි! වලංගු වන්නේ ${ent.validUntil ? formatDateTime(ent.validUntil) : "plan කාලය"} දක්වා 🎉`;
    toast(msg, { kind: "celebrate", duration: 6500 });
    if (variant === "locked") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    if (variant === "modal" && onActivated) {
      closeTimer.current = window.setTimeout(() => {
        onActivated();
      }, 1400);
    }
  }

  return (
    <div className="space-y-4">
      <div
        className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl px-3.5 py-3 text-[0.82rem] font-bold ${statusClass}`}
      >
        <span className="shrink-0">{statusIcon}</span>
        <span className="min-w-0">{statusText}</span>
      </div>

      {license.offline ? (
        <div className="flex items-start gap-2 rounded-2xl border border-line bg-surface-2 px-3.5 py-2.5 text-[0.78rem] leading-relaxed text-muted">
          <WifiOff size={15} className="mt-0.5 shrink-0" />
          දැනට offline. Approval key එක සක්‍රීය කිරීමට internet සම්බන්ධතාවක් අවශ්‍යයි — සම්බන්ධ වූ පසු නැවත උත්සාහ කරන්න.
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Step 1 — request key + reload + WhatsApp */}
        <section className="flex flex-col rounded-[22px] border border-line bg-surface-2/70 p-4">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-[0.82rem] font-extrabold text-white">
              1
            </span>
            <div>
              <h3 className="text-[0.96rem] font-extrabold leading-tight text-ink">
                Request key එක යවන්න
              </h3>
              <p className="text-[0.72rem] font-semibold text-muted">
                Rs 50 reload + receipt එක WhatsApp කරන්න
              </p>
            </div>
          </div>

          <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5">
            <span className="text-[0.72rem] font-extrabold uppercase tracking-[0.1em] text-muted">
              ඔබේ Request Key
            </span>
            <button
              type="button"
              className="btn btn-soft btn-sm px-2.5 py-1"
              onClick={() => handleCopy(requestKey, "request", "Request key එක copy කළා ✅")}
              disabled={!requestKey}
            >
              {copied === "request" ? <Check size={13} /> : <Copy size={13} />}
              {copied === "request" ? "Copy වුණා" : "Copy"}
            </button>
          </div>
          <div className="select-all break-all rounded-xl border border-line bg-surface px-3.5 py-3 font-mono text-[0.78rem] font-semibold leading-relaxed tracking-wide text-ink">
            {requestKey || "…"}
          </div>
          <p className="mt-1.5 px-0.5 text-[0.72rem] leading-relaxed text-muted">
            මේ key එක හරියටම copy කරන්න. Admin එයාලා මේකට ගැලපෙන approval key එකක් හදලා එවනවා.
          </p>

          <button
            type="button"
            className="btn btn-ghost btn-sm mt-3 w-full"
            onClick={() =>
              handleCopy(
                buildWhatsAppMessage(requestKey),
                "message",
                "WhatsApp message එක copy කළා — WhatsApp වල paste කරලා යවන්න ✅",
              )
            }
            disabled={!requestKey}
          >
            {copied === "message" ? <Check size={14} /> : <Copy size={14} />}
            {copied === "message" ? "Message copy වුණා" : "Request key + message copy කරන්න"}
          </button>

          <div className="mt-4 rounded-2xl border border-line bg-surface p-3">
            <div className="mb-2 flex items-center gap-1.5 text-[0.76rem] font-extrabold text-ink">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-soft text-[0.62rem] font-extrabold text-[var(--accent-strong)]">
                Rs
              </span>
              Rs 50 reload කරන්න මේ අංකයකට
            </div>
            <div className="grid grid-cols-2 gap-2">
              {RELOAD_NUMBERS.map((n, i) => (
                <button
                  key={n.display}
                  type="button"
                  onClick={() =>
                    handleCopy(n.display, `number-${i}`, `${n.pretty} copy කළා ✅`)
                  }
                  className="group rounded-xl border border-line bg-surface-2 px-2.5 py-2 text-left transition hover:border-brand/50 hover:bg-brand-soft/50"
                  title="අංකය copy කරන්න"
                >
                  <span className="block text-[0.64rem] font-bold text-muted">
                    {copied === `number-${i}` ? "Copy වුණා ✓" : "Reload අංකය · tap"}
                  </span>
                  <span className="mt-0.5 block font-sans text-[0.94rem] font-extrabold leading-tight tracking-tight text-ink">
                    {n.pretty}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[0.71rem] leading-relaxed text-muted">
              Reload කළ පසු receipt එකේ හෝ reload confirmation එකේ screenshot එක සුරකින්න. එය request key එකත් සමඟ යවන්න.
            </p>

            <div className="mt-3 grid grid-cols-1 gap-2 min-[430px]:grid-cols-2">
              {RELOAD_NUMBERS.map((n) => (
                <a
                  key={n.wa}
                  href={whatsAppUrl(n.wa, requestKey)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-whatsapp btn-sm w-full text-[0.76rem]"
                  aria-label={`WhatsApp ${n.pretty} වෙත යවන්න`}
                >
                  <MessageCircle size={15} />
                  WhatsApp {n.pretty}
                  <ArrowRight size={13} className="opacity-75" />
                </a>
              ))}
            </div>
            <p className="mt-2 flex items-start gap-1.5 text-[0.7rem] leading-relaxed text-muted">
              <BellRing size={12} className="mt-0.5 shrink-0" />
              WhatsApp button එක එබුවම message එක සූදානම් වේ — receipt එකේ screenshot එක attach කරලා යවන්න.
            </p>
          </div>
        </section>

        {/* Step 2 — approval key form */}
        <section className="flex flex-col rounded-[22px] border border-line bg-surface-2/70 p-4">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-[0.82rem] font-extrabold text-[#2c1707]">
              2
            </span>
            <div>
              <h3 className="text-[0.96rem] font-extrabold leading-tight text-ink">
                Approval key එකෙන් සක්‍රීය කරන්න
              </h3>
              <p className="text-[0.72rem] font-semibold text-muted">
                Admin ගෙන් ලැබුණු key එක paste කරන්න
              </p>
            </div>
          </div>

          {justActivated ? (
            <div className="mb-3 flex items-start gap-2.5 rounded-2xl bg-brand-soft px-3.5 py-3 text-[0.82rem] font-bold leading-relaxed text-brand">
              <BadgeCheck size={18} className="mt-0.5 shrink-0" />
              <span>
                සාර්ථකයි! {entitlementLabel(justActivated)} සක්‍රීය විය. 🎉
              </span>
            </div>
          ) : null}

          {lifetime ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-brand/25 bg-brand-soft/60 px-4 py-8 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-white shadow-[0_14px_26px_-16px_var(--brand)]">
                <ShieldCheck size={26} />
              </div>
              <h4 className="font-display text-[1.05rem] font-extrabold text-ink">
                DailyWin Lifetime ඔබේ! 🎉
              </h4>
              <p className="mt-1.5 max-w-[18rem] text-[0.82rem] leading-relaxed text-muted">
                ඔබේ ගිණුමට Lifetime ප්‍රවේශය සක්‍රීයයි. තවදුරටත් approval key අවශ්‍ය නැහැ — දිගටම ඔබේ Flow එක ගොඩනගන්න.
              </p>
            </div>
          ) : (
            <form onSubmit={handleActivate} className="flex flex-1 flex-col" noValidate>
              {paidActive ? (
                <div className="mb-3 rounded-2xl border border-brand/20 bg-brand-soft/60 px-3.5 py-2.5 text-[0.78rem] font-semibold leading-relaxed text-ink">
                  දැනට ඔබට සක්‍රීය කාලයක් ඇත. තව approval key එකක් එකතු කළොත්, එහි දින ගණන දැනට තියෙන කාලයට එකතු වේ.
                </div>
              ) : null}

              <label htmlFor="approval-key-input" className="field-label">
                Approval Key
              </label>
              <textarea
                id="approval-key-input"
                className="textarea min-h-[6.4rem] resize-none break-all font-mono text-[0.8rem] font-semibold leading-relaxed tracking-wide"
                placeholder="AP-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                value={approval}
                onChange={(e) => {
                  setApproval(e.target.value);
                  if (error) setError(null);
                }}
                rows={3}
                maxLength={300}
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="characters"
                aria-invalid={Boolean(error)}
                aria-describedby="approval-key-help"
              />

              {error ? (
                <p
                  role="alert"
                  className="mt-2.5 flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-2.5 text-[0.8rem] font-semibold leading-relaxed text-danger"
                >
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                className="btn btn-primary btn-lg mt-3.5 w-full"
                disabled={submitting || !approval.trim()}
              >
                {submitting ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    පරීක්ෂා කරනවා…
                  </>
                ) : (
                  <>
                    <KeyRound size={18} />
                    සක්‍රීය කරන්න
                  </>
                )}
              </button>

              <p id="approval-key-help" className="mt-3 px-0.5 text-[0.72rem] leading-relaxed text-muted">
                Approval key එක ඔබේ request key එකට පමණක් වලංගු වේ. Key එකක් සාදා දින 7ක් ඇතුළත එය සක්‍රීය කළ යුතුයි. නොමිලේ දින ඉතිරිව ඇත්නම්, ගෙවූ කාලය ඒවාට පසුව ආරම්භ වේ.
              </p>

              {variant === "modal" && onClose && !paidActive ? (
                <div className="mt-auto pt-3 text-center">
                  <button
                    type="button"
                    className="text-[0.76rem] font-bold text-muted underline decoration-line-strong underline-offset-4 transition hover:text-ink"
                    onClick={onClose}
                  >
                    පස්සේ සක්‍රීය කරගන්නම්
                  </button>
                </div>
              ) : null}
            </form>
          )}

          <div className="mt-4 flex items-start gap-2 rounded-xl bg-surface px-3 py-2.5 text-[0.72rem] leading-relaxed text-muted ring-1 ring-line">
            <MessageCircle size={13} className="mt-0.5 shrink-0 text-[var(--whatsapp)]" />
            <span>
              Approval key එක ලැබුණේ නැත්නම් හෝ ගැටලුවක් ඇත්නම් WhatsApp කරන්න:{" "}
              <strong className="font-sans font-bold text-ink">078 738 6366</strong> හෝ{" "}
              <strong className="font-sans font-bold text-ink">071 895 0143</strong>.
            </span>
          </div>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-center text-[0.72rem] font-semibold text-muted">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck size={13} className="text-brand" />
          ගෙවීම තහවුරු වූ පසු admin විසින් නිකුත් කරන ලද key එකක් පමණි
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Lock size={12} className="text-brand" />
          ඔබේ දත්ත මේ උපාංගයේම රහසිගතව ගබඩා වේ
        </span>
      </div>
    </div>
  );
}

export function PaywallScreen({ license }: { license: UseLicenseResult }) {
  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await license.refresh();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 -top-32 h-[25rem] w-[25rem] rounded-full bg-accent-soft opacity-80 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-36 -right-28 h-[24rem] w-[24rem] rounded-full bg-brand-soft opacity-80 blur-3xl"
      />
      <div className="relative mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-4 pb-10 pt-5 sm:px-6 sm:pt-7">
        <header className="flex items-center justify-between gap-3">
          <Brand size={38} subtitle="Daily Flow" />
          <div className="flex items-center gap-2">
            {license.offline ? (
              <span className="pill hidden border border-line bg-surface/80 text-muted sm:inline-flex">
                <WifiOff size={12} />
                Offline
              </span>
            ) : null}
            <button
              type="button"
              className="btn btn-ghost btn-sm bg-surface/70 backdrop-blur"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "පරීක්ෂා කරනවා…" : "යාවත්කාලීන කරන්න"}
            </button>
          </div>
        </header>

        <main className="flex flex-1 flex-col justify-center py-7 sm:py-9">
          <div className="mx-auto mb-6 max-w-[42rem] text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[22px] bg-accent-soft text-[var(--accent-strong)] shadow-[0_18px_32px_-20px_rgba(201,108,37,0.9)]">
              <Lock size={28} strokeWidth={2.2} />
            </div>
            <div className="eyebrow mb-2">නොමිලේ දින 3 අවසන්</div>
            <h1 className="font-display text-[1.7rem] font-extrabold leading-[1.35] tracking-[-0.01em] text-ink sm:text-[2.2rem]">
              ඔබේ Daily Flow එක නවත්වන්න එපා.
              <br className="hidden sm:block" /> දිගටම යමු.
            </h1>
            <p className="mx-auto mt-3 max-w-[35rem] text-[0.9rem] leading-relaxed text-muted">
              ඔබේ වැඩ, Goals සහ Routines ආරක්ෂිතව මේ උපාංගයේම තියෙනවා — කිසිවක් මකා නැහැ. Rs 50 reload එකක් සමඟ approval key එකක් ලබාගෙන, තත්පර කිහිපයකින් DailyWin නැවත සක්‍රීය කරගන්න.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3.5 py-1.5 text-[0.76rem] font-semibold text-muted backdrop-blur">
              <ShieldCheck size={14} className="text-brand" />
              ඔබේ දත්ත මකා නැහැ · මේ උපාංගයේම ආරක්ෂිතයි
            </div>
          </div>

          <section className="card mx-auto w-full max-w-[1020px] p-4 sm:p-6">
            <ActivationContent license={license} variant="locked" />
          </section>
        </main>

        <footer className="mt-4 text-center text-[0.74rem] font-semibold text-muted">
          DailyWin · Daily Flow · සහාය හෝ reload: WhatsApp{" "}
          <span className="font-sans">078 738 6366</span> / <span className="font-sans">071 895 0143</span>
        </footer>
      </div>
    </div>
  );
}

export function ActivationModal({
  open,
  onClose,
  license,
  onActivated,
}: {
  open: boolean;
  onClose: () => void;
  license: UseLicenseResult;
  onActivated?: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow="Approval key"
      title={
        license.lifetime
          ? "Lifetime ප්‍රවේශය සක්‍රීයයි 🎉"
          : license.paidActive
            ? "ඔබේ DailyWin plan එක"
            : "DailyWin සක්‍රීය කරන්න"
      }
      footer={
        <div className="flex justify-end">
          <button type="button" className="btn btn-ghost w-full sm:w-auto" onClick={onClose}>
            වසන්න
          </button>
        </div>
      }
    >
      <div className="pt-1">
        <ActivationContent
          license={license}
          variant="modal"
          onClose={onClose}
          onActivated={() => {
            onClose();
            onActivated?.();
          }}
        />
      </div>
    </Modal>
  );
}
