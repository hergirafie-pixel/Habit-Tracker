import React, { useEffect, useMemo, useState } from "react";

// ======================
// Mini Habit Tracker — Rafi
// - React + TailwindCSS, single-file, mobile-first
// - LocalStorage persistence per month
// - Daily checklist, monthly progress (rings + bars)
// - Random daily quote (>=30)
// ======================

// ---- Helpers
const HABITS = {
  exercise: {
    key: "exercise",
    label: "Olahraga",
    icon: "🏃",
    target: 12,
    color: {
      ring: "text-emerald-400",
      bar: "bg-emerald-400",
      glow: "shadow-[0_0_24px_rgba(16,185,129,0.35)]",
    },
  },
  reading: {
    key: "reading",
    label: "Baca Buku",
    icon: "📖",
    target: 15,
    color: {
      ring: "text-sky-400",
      bar: "bg-sky-400",
      glow: "shadow-[0_0_24px_rgba(56,189,248,0.35)]",
    },
  },
  journaling: {
    key: "journaling",
    label: "Journaling",
    icon: "✍️",
    target: 20,
    color: {
      ring: "text-amber-300",
      bar: "bg-amber-300",
      glow: "shadow-[0_0_24px_rgba(252,211,77,0.35)]",
    },
  },
};

const ORDERED = [HABITS.exercise, HABITS.reading, HABITS.journaling];

function pad2(n) {
  return n.toString().padStart(2, "0");
}

function getMonthKey(y, m) {
  // m is 0-based
  return `${y}-${pad2(m + 1)}`;
}

function daysInMonth(year, month0) {
  return new Date(year, month0 + 1, 0).getDate();
}

function startOfMonthDow(year, month0) {
  // 0=Sun ... 6=Sat
  return new Date(year, month0, 1).getDay();
}

function dayOfYear(date) {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date - start;
  const oneDay = 1000 * 60 * 60 * 24;
  return Math.floor(diff / oneDay);
}

const QUOTES = [
  "Small steps compound into big wins.",
  "Discipline beats motivation.",
  "Done is better than perfect.",
  "Consistency builds confidence.",
  "One page, one rep, one line.",
  "Grow 1% today.",
  "You don't need more time—just start.",
  "Momentum loves action.",
  "The work reveals the path.",
  "Show up, even when it's messy.",
  "Tiny habits, massive change.",
  "Make it obvious, make it easy.",
  "Stack your wins.",
  "Your future self is watching.",
  "Less friction, more action.",
  "Keep the streak alive.",
  "Progress over pride.",
  "Systems > goals.",
  "Clarity creates speed.",
  "Start now, adjust later.",
  "Breathe. Begin.",
  "Read a page today.",
  "Move your body, clear your mind.",
  "Write it out.",
  "One day at a time.",
  "If it's important, schedule it.",
  "Make it a non-negotiable.",
  "Trust your routine.",
  "Energy follows focus.",
  "Little by little becomes a lot.",
  "Keep promises to yourself.",
  "You got this, Rafi.",
  "Win the morning, win the day.",
  "Simplicity scales.",
];

function pickQuoteFor(date) {
  const i = dayOfYear(date) % QUOTES.length;
  return QUOTES[i];
}

function makeBlankMonth(year, month0) {
  const n = daysInMonth(year, month0);
  const days = Array.from({ length: n }, (_, i) => ({
    d: i + 1,
    exercise: false,
    reading: false,
    journaling: false,
  }));
  return { year, month0, days, version: 1 };
}

function loadMonth(year, month0) {
  const key = `habit-tracker-${getMonthKey(year, month0)}`;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return makeBlankMonth(year, month0);
    const parsed = JSON.parse(raw);
    // Healing: ensure correct length and fields
    const expected = daysInMonth(year, month0);
    if (!parsed.days || parsed.days.length !== expected) {
      const blank = makeBlankMonth(year, month0);
      // merge by day index if possible
      const min = Math.min(blank.days.length, (parsed.days || []).length);
      for (let i = 0; i < min; i++) {
        blank.days[i] = {
          d: i + 1,
          exercise: !!parsed.days[i]?.exercise,
          reading: !!parsed.days[i]?.reading,
          journaling: !!parsed.days[i]?.journaling,
        };
      }
      return blank;
    }
    // Ensure fields exist
    parsed.days = parsed.days.map((day, i) => ({
      d: i + 1,
      exercise: !!day.exercise,
      reading: !!day.reading,
      journaling: !!day.journaling,
    }));
    return parsed;
  } catch (e) {
    console.warn("Failed to load month, using blank", e);
    return makeBlankMonth(year, month0);
  }
}

function saveMonth(data) {
  const key = `habit-tracker-${getMonthKey(data.year, data.month0)}`;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.warn("Failed to save month", e);
  }
}

function classNames(...arr) {
  return arr.filter(Boolean).join(" ");
}

function Ring({ percent = 0, size = 92, stroke = 10, className = "" }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const dash = Math.max(0, Math.min(1, percent)) * circ;
  return (
    <svg width={size} height={size} className={className}>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        className="text-slate-700"
        strokeWidth={stroke}
        stroke="currentColor"
        fill="none"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        strokeWidth={stroke}
        strokeDasharray={`${dash} ${circ - dash}`}
        strokeLinecap="round"
        className="transition-all duration-500 ease-out"
        stroke="currentColor"
        fill="none"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

function useTodayTz() {
  // Simple wrapper; browser handles TZ. User is Asia/Jakarta (UTC+7) — ok for client-side.
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function MiniHabitTrackerRafi() {
  const now = useTodayTz();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth0, setViewMonth0] = useState(now.getMonth()); // 0-based
  const [data, setData] = useState(() => loadMonth(now.getFullYear(), now.getMonth()));

  // when view month changes, load its data
  useEffect(() => {
    const loaded = loadMonth(viewYear, viewMonth0);
    setData(loaded);
  }, [viewYear, viewMonth0]);

  // auto-save on data changes for viewed month
  useEffect(() => {
    if (!data) return;
    saveMonth(data);
  }, [data]);

  const monthKey = getMonthKey(viewYear, viewMonth0);
  const todayKey = getMonthKey(now.getFullYear(), now.getMonth());
  const isViewingCurrentMonth = monthKey === todayKey;

  const nDays = daysInMonth(viewYear, viewMonth0);
  const startDow = startOfMonthDow(viewYear, viewMonth0); // 0=Sun

  // Compute stats
  const counts = useMemo(() => {
    const c = { exercise: 0, reading: 0, journaling: 0 };
    data.days.forEach((d) => {
      if (d.exercise) c.exercise++;
      if (d.reading) c.reading++;
      if (d.journaling) c.journaling++;
    });
    return c;
  }, [data]);

  const targets = {
    exercise: HABITS.exercise.target,
    reading: HABITS.reading.target,
    journaling: HABITS.journaling.target,
  };

  const perc = {
    exercise: Math.min(1, counts.exercise / targets.exercise),
    reading: Math.min(1, counts.reading / targets.reading),
    journaling: Math.min(1, counts.journaling / targets.journaling),
  };

  const quote = pickQuoteFor(now);

  function toggle(dayIdx, habitKey) {
    setData((prev) => {
      const next = { ...prev, days: prev.days.map((d) => ({ ...d })) };
      next.days[dayIdx][habitKey] = !next.days[dayIdx][habitKey];
      return next;
    });
  }

  function resetMonth() {
    if (!confirm("Reset data bulan ini? Tindakan ini tidak bisa dibatalkan.")) return;
    setData(makeBlankMonth(viewYear, viewMonth0));
  }

  function changeMonth(delta) {
    const d = new Date(viewYear, viewMonth0 + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth0(d.getMonth());
  }

  const monthName = new Date(viewYear, viewMonth0, 1).toLocaleString("id-ID", {
    month: "long",
    year: "numeric",
  });

  const isTodayInView = isViewingCurrentMonth ? now.getDate() : null;

  return (
    <div className="min-h-screen w-full bg-[#0b1220] text-slate-100">
      {/* Header */}
      <div className="sticky top-0 z-20 backdrop-blur supports-[backdrop-filter]:bg-[#0b1220]/70">
        <header className="max-w-5xl mx-auto px-4 pt-5 pb-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
                Mini Habit Tracker <span className="text-amber-300">Rafi</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-400">Visual elegan, mobile-first, dengan progres bulanan & kutipan harian.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => changeMonth(-1)}
                className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-2 text-sm"
                aria-label="Bulan sebelumnya"
              >
                ◀
              </button>
              <div className="px-3 py-2 text-sm font-medium rounded-xl bg-slate-800/70 border border-slate-700/60">
                {monthName}
              </div>
              <button
                onClick={() => changeMonth(1)}
                className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-2 text-sm"
                aria-label="Bulan berikutnya"
              >
                ▶
              </button>
            </div>
          </div>

          {/* Quick Rings */}
          <div className="mt-4 grid grid-cols-3 gap-3">
            {ORDERED.map((h) => (
              <div
                key={h.key}
                className={classNames(
                  "relative rounded-2xl p-3 bg-slate-900/70 border border-slate-800",
                  "flex items-center gap-3"
                )}
              >
                <div className="relative">
                  <div className={classNames("absolute inset-0 blur-md opacity-60", h.color.glow)} />
                  <Ring
                    percent={perc[h.key]}
                    className={classNames(h.color.ring)}
                    size={78}
                    stroke={9}
                  />
                  <div className="absolute inset-0 flex items-center justify-center text-sm font-semibold">
                    {Math.round(perc[h.key] * 100)}%
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs uppercase tracking-wider text-slate-400">{h.label}</div>
                  <div className="flex items-center gap-2 text-sm mt-0.5">
                    <span className="text-xl leading-none">{h.icon}</span>
                    <span className="text-slate-200">
                      {counts[h.key]} / {targets[h.key]} <span className="text-slate-400">kali</span>
                    </span>
                  </div>
                  <div className="h-2 mt-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={classNames("h-full transition-all duration-500", h.color.bar)}
                      style={{ width: `${Math.min(100, (counts[h.key] / targets[h.key]) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </header>
      </div>

      <main className="max-w-5xl mx-auto px-4 pb-16">
        {/* Quote of the Day */}
        <section className="mt-4">
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 border border-slate-700 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="text-2xl">✨</div>
              <div>
                <div className="text-xs uppercase tracking-wider text-slate-400">Kutipan Hari Ini</div>
                <div className="text-base sm:text-lg font-medium text-amber-200">{quote}</div>
              </div>
            </div>
            <div className="hidden sm:block text-xs text-slate-400">
              {now.toLocaleDateString("id-ID", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}
            </div>
          </div>
        </section>

        {/* Today Quick Toggles */}
        {isViewingCurrentMonth && (
          <section className="mt-4">
            <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h2 className="text-sm font-semibold tracking-wide text-slate-300 uppercase">Checklist Hari Ini</h2>
                <div className="text-xs text-slate-400">Hari ke-{isTodayInView}</div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {ORDERED.map((h) => {
                  const done = data.days[isTodayInView - 1]?.[h.key];
                  return (
                    <button
                      key={h.key}
                      onClick={() => toggle(isTodayInView - 1, h.key)}
                      className={classNames(
                        "rounded-2xl px-3 py-4 text-left border transition-all",
                        done
                          ? "bg-slate-800/90 border-slate-700 ring-2 ring-offset-0 ring-emerald-400/40"
                          : "bg-slate-900/70 border-slate-800 hover:border-slate-700"
                      )}
                    >
                      <div className="text-2xl">{h.icon}</div>
                      <div className="text-sm font-medium mt-1">{h.label}</div>
                      <div className={classNames("text-xs mt-1", done ? "text-emerald-300" : "text-slate-400")}>{done ? "Selesai" : "Belum"}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Month Grid */}
        <section className="mt-5">
          <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold tracking-wide text-slate-300 uppercase">Kalender Bulanan</h2>
              <button onClick={resetMonth} className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700">Reset Bulan Ini</button>
            </div>
            <div className="grid grid-cols-7 gap-2 text-[11px] sm:text-xs text-slate-400 mb-2">
              {"Min,Sen,Sel,Rab,Kam,Jum,Sab".split(",").map((d) => (
                <div key={d} className="text-center">{d}</div>
              ))}
            </div>

            {/* Build empty cells before day 1 */}
            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: (startDow + 6) % 7 }).map((_, i) => (
                <div key={`e${i}`} className="aspect-square rounded-xl bg-transparent"></div>
              ))}
              {data.days.map((day, idx) => {
                const isToday = isViewingCurrentMonth && now.getDate() === day.d;
                return (
                  <div
                    key={day.d}
                    className={classNames(
                      "rounded-xl p-1.5 sm:p-2 border bg-slate-900/60",
                      isToday ? "border-amber-300/60" : "border-slate-800"
                    )}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className={classNames("text-[11px] sm:text-xs font-semibold", isToday ? "text-amber-200" : "text-slate-300")}>{day.d}</div>
                      <div className="hidden sm:flex gap-1">
                        {ORDERED.map((h) => (
                          <span key={h.key} className={classNames("text-[13px]", day[h.key] ? "opacity-100" : "opacity-30")}>{h.icon}</span>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {ORDERED.map((h) => (
                        <button
                          key={h.key}
                          onClick={() => toggle(idx, h.key)}
                          className={classNames(
                            "h-7 sm:h-8 rounded-lg text-[13px] sm:text-sm flex items-center justify-center border transition",
                            day[h.key]
                              ? "bg-slate-800 border-slate-700"
                              : "bg-slate-950/40 border-slate-800 hover:border-slate-700"
                          )}
                          title={`${h.label} — ${day[h.key] ? "Selesai" : "Belum"}`}
                        >
                          {day[h.key] ? "✓" : h.icon}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Legend */}
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-slate-800 border border-slate-700 inline-block" /> Selesai</span>
              <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-slate-950/40 border border-slate-800 inline-block" /> Belum</span>
              <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded border border-amber-300 inline-block" /> Hari ini</span>
            </div>
          </div>
        </section>

        {/* Monthly Summary Bars */}
        <section className="mt-5">
          <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4">
            <h2 className="text-sm font-semibold tracking-wide text-slate-300 uppercase mb-3">Ringkasan Progres Bulanan</h2>
            <div className="grid sm:grid-cols-3 gap-4">
              {ORDERED.map((h) => (
                <div key={h.key} className="rounded-2xl p-4 bg-slate-900 border border-slate-800">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{h.icon}</span>
                      <div>
                        <div className="text-sm font-medium">{h.label}</div>
                        <div className="text-xs text-slate-400">Target {targets[h.key]}x</div>
                      </div>
                    </div>
                    <div className={classNames("text-right text-sm font-semibold", h.color.ring)}>
                      {counts[h.key]}x
                    </div>
                  </div>
                  <div className="mt-3 h-28 relative">
                    {/* Simple bar chart: fill from bottom */}
                    <div className="absolute inset-0 rounded-xl bg-slate-950/30 border border-slate-800 overflow-hidden" />
                    <div className="absolute inset-x-2 bottom-2 top-2 flex items-end">
                      <div className="w-full flex items-end">
                        <div className="w-full">
                          <div className="w-full h-full relative">
                            <div
                              className={classNames("absolute bottom-0 left-0 right-0 rounded-xl", h.color.bar)}
                              style={{ height: `${Math.min(100, (counts[h.key] / Math.max(1, targets[h.key])) * 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 text-xs text-slate-400">
                    {Math.round(perc[h.key] * 100)}% tercapai • sisa {Math.max(0, targets[h.key] - counts[h.key])}x
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-6 text-center text-xs text-slate-500">
          Dibuat untuk Rafi • Simpan otomatis per bulan • Desain: navy + aksen pastel/emas
        </footer>
      </main>
    </div>
  );
}
