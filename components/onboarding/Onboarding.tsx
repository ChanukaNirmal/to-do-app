"use client";

import React, { useState } from "react";
import {
  BellRing,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ListTodo,
  Minus,
  Monitor,
  Moon,
  Plus,
  Repeat2,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
} from "lucide-react";
import { Brand, LogoMark } from "@/components/ui/Logo";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastProvider";
import { SCHEDULE_TEMPLATES } from "@/lib/templates";
import type { ThemePref } from "@/lib/types";
import { celebrate } from "@/lib/celebrate";

const STEPS = ["සාදරයෙන් පිළිගන්නවා", "ඔයා ගැන", "Daily Flow"] as const;

type TemplateChoice = string | "none";

const FEATURES = [
  {
    icon: ListTodo,
    title: "අද / සතිය / විශේෂ දින",
    text: "වැඩ ටික නිම කරන්න ඕනේ කවදාටද කියලා තෝරලා, ටික් එක දාලා ඉවර කරන්න.",
  },
  {
    icon: Repeat2,
    title: "සතියපුරා දුවන Routine",
    text: "දවසේ කාල කොටස් එක පාරක් සැලසුම් කරන්න — ඒවා සතියෙන් සතියට නැවත එනවා.",
  },
  {
    icon: Target,
    title: "Goals සහ ප්‍රගතිය",
    text: "ලොකු Goals පියවරවලට කඩලා, අඛණ්ඩතාවය සහ දිනුම් නිරීක්ෂණය කරන්න.",
  },
  {
    icon: BellRing,
    title: "වේලාවට මතක් කිරීම්",
    text: "වැඩ සහ Routine කොටස් වේලාවට මතක් කරගන්න — දවස අවසානයේ සාරාංශයත් එනවා.",
  },
] as const;

const THEME_OPTIONS: { id: ThemePref; label: string; sub: string; icon: React.ElementType }[] = [
  { id: "light", label: "දීප්ත", sub: "දවල් කාලයට", icon: Sun },
  { id: "dark", label: "අඳුරු", sub: "රෑ කාලයට", icon: Moon },
  { id: "system", label: "පද්ධතිය", sub: "ඔයාගේ device එකට", icon: Monitor },
];

const TARGET_PRESETS = [
  { value: 2, label: "සැහැල්ලු" },
  { value: 3, label: "සමතුලිත" },
  { value: 5, label: "අභියෝගාත්මක" },
];

export function Onboarding() {
  const { data, updateSettings, applyTemplate } = useStore();
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(data.settings.name);
  const [target, setTarget] = useState(data.settings.dailyTarget || 3);
  const [theme, setTheme] = useState<ThemePref>(data.settings.theme || "light");
  const [templateId, setTemplateId] = useState<TemplateChoice>("balanced");
  const [finishing, setFinishing] = useState(false);

  const activeTheme = theme;

  function chooseTheme(next: ThemePref) {
    setTheme(next);
    updateSettings({ theme: next });
  }

  function finish() {
    if (finishing) return;
    setFinishing(true);
    updateSettings({
      name: name.trim(),
      dailyTarget: target,
      theme,
      onboarded: true,
    });
    try {
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch {
      window.scrollTo(0, 0);
    }
    if (templateId !== "none") {
      const template = SCHEDULE_TEMPLATES.find((t) => t.id === templateId);
      if (template) applyTemplate(template);
    }
    toast("DailyWin සූදානම්! අදේ පළවෙනි පියවර තියමු. ✨", { kind: "celebrate", duration: 5000 });
    void celebrate("success");
  }

  function goNext() {
    if (step < STEPS.length - 1) {
      setStep((s) => s + 1);
      window.scrollTo(0, 0);
    } else {
      finish();
    }
  }

  function goBack() {
    if (step > 0) {
      setStep((s) => s - 1);
      window.scrollTo(0, 0);
    }
  }

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 -top-36 h-[26rem] w-[26rem] rounded-full bg-brand-soft opacity-70 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -left-32 h-[24rem] w-[24rem] rounded-full bg-accent-soft opacity-80 blur-3xl"
      />

      <div className="relative mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 pb-8 pt-5 sm:px-6 sm:pt-7">
        <header className="flex items-center justify-between gap-3">
          <Brand size={38} subtitle="Daily Flow" />
          <span className="pill border border-line bg-surface/80 text-brand shadow-[var(--card-shadow)] backdrop-blur">
            <Sparkles size={13} className="text-accent" />
            දින 3ක් නොමිලේ
          </span>
        </header>

        {/* Progress */}
        <div className="mt-6">
          <div className="flex items-center gap-1.5">
            {STEPS.map((s, i) => (
              <div key={s} className="flex flex-1 items-center gap-1.5">
                <span
                  className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                    i <= step ? "bg-brand" : "bg-line"
                  }`}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between text-[0.74rem] font-bold">
            <span className="text-brand">
              පියවර {step + 1} / {STEPS.length} · {STEPS[step]}
            </span>
            <span className="text-muted">තත්පර 30කින් සූදානම්</span>
          </div>
        </div>

        <main className="mt-5 flex-1">
          {step === 0 ? (
            <section className="animate-enter space-y-4">
              <div className="hero-card p-6 sm:p-8">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[0.74rem] font-bold text-white/90 backdrop-blur-sm">
                  <LogoMark size={18} />
                  DailyWin — සිංහල දෛනික සැලස්මක්
                </div>
                <h1 className="font-display text-[1.75rem] font-extrabold leading-[1.35] tracking-[-0.01em] text-white sm:text-[2.35rem] sm:leading-[1.3]">
                  ඔබේ දවස. ඔබේ Flow එක.
                  <br />
                  <span className="text-[#FFC98A]">ඔබේ ජයග්‍රහණ.</span>
                </h1>
                <p className="mt-4 max-w-[34rem] text-[0.92rem] leading-relaxed text-white/85 sm:text-[0.98rem]">
                  අද කරන්න ඕනේ දේවල් ලියලා, ටික් එක දාලා ඉවර කරන්න. ඔබේ දවසේ කාල කොටස් සතියපුරා නැවත නැවත Routine එකක් විදියට දුවන්න දෙන්න. සෑම පියවරකදීම ඔබව ඉදිරියට තල්ලු කරන DailyWin ඔබ සමඟ.
                </p>
                <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {FEATURES.map((f) => {
                    const Icon = f.icon;
                    return (
                      <div
                        key={f.title}
                        className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.07] p-3.5 backdrop-blur-sm"
                      >
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/12 text-[#FFC98A]">
                          <Icon size={18} />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[0.86rem] font-extrabold text-white">{f.title}</div>
                          <p className="mt-0.5 text-[0.77rem] leading-relaxed text-white/72">{f.text}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="card flex items-start gap-3 p-4 sm:items-center sm:p-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                  <ShieldCheck size={20} />
                </div>
                <p className="text-[0.82rem] leading-relaxed text-muted">
                  <strong className="font-bold text-ink">දින 3ක් සම්පූර්ණයෙන්ම නොමිලේ.</strong> ඊට පස්සේ දිගටම පාවිච්චි කරන්න Rs 50 පමණක් වන reload එකක් සමඟ ලබාගන්න approval key එකක්. ඔබේ වැඩ, Goals සහ Routines මේ උපාංගයේම ආරක්ෂිතව ඉතිරි වේ.
                </p>
              </div>
            </section>
          ) : null}

          {step === 1 ? (
            <section className="animate-enter space-y-4">
              <div className="card p-5 sm:p-6">
                <div className="eyebrow mb-1">ඔයා ගැන පොඩි දෙයක්</div>
                <h2 className="font-display text-[1.35rem] font-extrabold leading-snug text-ink sm:text-[1.55rem]">
                  අපි ඔයාව කොහොමද අමතන්න ඕනේ?
                </h2>
                <p className="mt-1.5 text-[0.85rem] leading-relaxed text-muted">
                  නම දැම්මොත් ඔයාගේ දවස පුරාම DailyWin ඔයාව නමින්ම ඇමතුවි. ඕනේ නැත්නම් හිස්ව තියන්න.
                </p>

                <label htmlFor="onboarding-name" className="field-label mt-5">
                  ඔයාගේ නම <span className="font-medium text-muted">(අමතර)</span>
                </label>
                <input
                  id="onboarding-name"
                  type="text"
                  className="input py-3 text-[1rem] font-semibold"
                  placeholder="උදා: නිමේෂ, සන්ධ්‍යා…"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={40}
                  autoComplete="given-name"
                />
              </div>

              <div className="card p-5 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="eyebrow mb-1">Today Missions</div>
                    <h3 className="font-display text-[1.12rem] font-extrabold text-ink">
                      දවසකට වැඩ කීයක් නිම කරන්නද?
                    </h3>
                    <p className="mt-1 max-w-[22rem] text-[0.82rem] leading-relaxed text-muted">
                      Target එක සම්පූර්ණ කරන හැම දවසකින්ම ඔබේ අඛණ්ඩතාවය (streak) වැඩි වේ. පස්සේ සැකසුම්වලින් වෙනස් කරගන්න පුළුවන්.
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center justify-center gap-3 self-start rounded-[22px] border border-line bg-surface-2 p-2 sm:self-center">
                    <button
                      type="button"
                      className="icon-btn h-11 w-11 border border-line bg-surface text-ink"
                      onClick={() => setTarget((v) => Math.max(1, v - 1))}
                      aria-label="Target අඩු කරන්න"
                    >
                      <Minus size={18} />
                    </button>
                    <div className="w-[4.6rem] text-center">
                      <div className="font-sans text-[2rem] font-extrabold leading-none tracking-tight text-brand">
                        {target}
                      </div>
                      <div className="mt-1 text-[0.68rem] font-bold text-muted">වැඩ / දවසකට</div>
                    </div>
                    <button
                      type="button"
                      className="icon-btn h-11 w-11 border border-line bg-surface text-ink"
                      onClick={() => setTarget((v) => Math.min(20, v + 1))}
                      aria-label="Target වැඩි කරන්න"
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {TARGET_PRESETS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setTarget(p.value)}
                      className={`rounded-full border px-3.5 py-1.5 text-[0.78rem] font-bold transition ${
                        target === p.value
                          ? "border-brand bg-brand-soft text-brand shadow-[inset_0_0_0_1px_var(--brand)]"
                          : "border-line bg-surface-2 text-muted hover:border-brand/40 hover:text-ink"
                      }`}
                      aria-pressed={target === p.value}
                    >
                      {p.value} · {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="card p-5 sm:p-6">
                <div className="eyebrow mb-1">පෙනුම</div>
                <h3 className="font-display text-[1.12rem] font-extrabold text-ink">කැමති තේමාව තෝරන්න</h3>
                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  {THEME_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = activeTheme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => chooseTheme(opt.id)}
                        aria-pressed={active}
                        className={`flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-4 text-center transition ${
                          active
                            ? "border-brand bg-brand-soft shadow-[inset_0_0_0_1px_var(--brand)]"
                            : "border-line bg-surface-2 hover:border-line-strong"
                        }`}
                      >
                        <span
                          className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                            active ? "bg-brand text-white" : "bg-surface text-muted"
                          }`}
                        >
                          <Icon size={19} />
                        </span>
                        <span className={`text-[0.84rem] font-extrabold ${active ? "text-brand" : "text-ink"}`}>
                          {opt.label}
                        </span>
                        <span className="text-[0.68rem] leading-tight text-muted">{opt.sub}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          ) : null}

          {step === 2 ? (
            <section className="animate-enter space-y-4">
              <div className="card p-5 sm:p-6">
                <div className="eyebrow mb-1">Daily Flow</div>
                <h2 className="font-display text-[1.35rem] font-extrabold leading-snug text-ink sm:text-[1.55rem]">
                  Template එකකින් පටන් ගමුද?
                </h2>
                <p className="mt-1.5 text-[0.85rem] leading-relaxed text-muted">
                  Routine එකක් තෝරාගත්තොත් එහි කොටස් ඔබේ Schedule එකට එකතු වේ. පස්සේ ඕනෑම වේලාවක, නමක් හෝ දිනයක් වෙනස් කරගන්න පුළුවන්.
                </p>

                <div className="mt-4 space-y-2.5">
                  {SCHEDULE_TEMPLATES.map((t) => {
                    const active = templateId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTemplateId(t.id)}
                        aria-pressed={active}
                        className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${
                          active
                            ? "border-brand bg-brand-soft/70 shadow-[inset_0_0_0_1px_var(--brand)]"
                            : "border-line bg-surface-2 hover:border-line-strong"
                        }`}
                      >
                        <span className="text-[1.55rem] leading-none">{t.emoji}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[0.95rem] font-extrabold text-ink">{t.name}</span>
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                                active ? "border-brand bg-brand text-white" : "border-line-strong bg-surface"
                              }`}
                            >
                              {active ? <Check size={12} strokeWidth={3.4} /> : null}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[0.8rem] leading-relaxed text-muted">{t.description}</p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {t.blocks.map((b) => (
                              <span
                                key={b.title}
                                className="rounded-lg bg-surface px-2 py-0.5 font-sans text-[0.67rem] font-bold text-muted ring-1 ring-line"
                              >
                                {b.startTime} · {b.title}
                              </span>
                            ))}
                          </div>
                        </div>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setTemplateId("none")}
                    aria-pressed={templateId === "none"}
                    className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition ${
                      templateId === "none"
                        ? "border-brand bg-brand-soft/70 shadow-[inset_0_0_0_1px_var(--brand)]"
                        : "border-line bg-surface-2 hover:border-line-strong"
                    }`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-muted ring-1 ring-line">
                      <CalendarCheck2 size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[0.92rem] font-extrabold text-ink">පස්සේ මමම හදාගන්නම්</div>
                      <p className="mt-0.5 text-[0.79rem] leading-relaxed text-muted">
                        හිස් Routine එකකින් පටන් ගෙන, අවශ්‍ය වෙද්දී කොටස් එකතු කරන්න.
                      </p>
                    </div>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                        templateId === "none" ? "border-brand bg-brand text-white" : "border-line-strong bg-surface"
                      }`}
                    >
                      {templateId === "none" ? <Check size={12} strokeWidth={3.4} /> : null}
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-line bg-accent-soft px-4 py-3.5">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[var(--accent-strong)]" />
                <p className="text-[0.81rem] leading-relaxed text-ink">
                  <strong className="font-extrabold">හැම දෙයක්ම පස්සේ වෙනස් කරගන්න පුළුවන්.</strong> නම, Target එක, Routine එකේ වේලාවන් සහ මතක් කිරීම් සැකසුම් පිටුවෙන් කැමති විටෙක වෙනස් කරන්න.
                </p>
              </div>
            </section>
          ) : null}
        </main>

        <footer className="mt-6 flex items-center gap-2.5">
          {step > 0 ? (
            <button type="button" className="btn btn-ghost btn-lg px-5" onClick={goBack}>
              <ChevronLeft size={18} />
              <span className="hidden sm:inline">පස්සට</span>
            </button>
          ) : null}
          <button type="button" className="btn btn-primary btn-lg flex-1" onClick={goNext} disabled={finishing}>
            {step === 0 ? (
              <>
                පටන් ගමු
                <ChevronRight size={18} />
              </>
            ) : step === 1 ? (
              <>
                ඊළඟට
                <ChevronRight size={18} />
              </>
            ) : (
              <>
                <Sparkles size={17} />
                DailyWin ආරම්භ කරන්න
              </>
            )}
          </button>
        </footer>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[0.72rem] font-semibold text-muted">
          <TrendingUp size={13} className="text-brand" />
          දින 3ක නොමිලේ අත්දැකීම · ඔබේ දත්ත මේ උපාංගයේම
        </p>
      </div>
    </div>
  );
}
