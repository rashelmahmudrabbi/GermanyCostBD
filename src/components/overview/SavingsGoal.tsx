'use client';

import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store';
import { calculateBudget, computeSavingsGoal, getEffectiveRate } from '@/lib/budget';
import { formatCurrency, formatNumber } from '@/lib/utils';
import costsData from '@/data/costs.json';
import { PiggyBank, CheckCircle2 } from 'lucide-react';

export function SavingsGoal() {
  const { items, exchangeRate, language, intake, setIntake } = useStore();

  const effectiveRate = getEffectiveRate(
    exchangeRate.manualOverride ? (exchangeRate.manualRate || exchangeRate.rate) : exchangeRate.rate,
    exchangeRate.bankMargin
  );
  const budget = calculateBudget(items, effectiveRate, 0, costsData.categories as any[]);
  // "Now" is read after mount: reading the clock during prerender is
  // unstable in this Next.js version and fails the production build.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
  }, []);
  const goal = computeSavingsGoal(
    budget.totalSelectedBDT,
    budget.totalActualBDT,
    intake,
    now ?? new Date(0)
  );

  const bn = language === 'bn';
  const [monthlyPlan, setMonthlyPlan] = useState<number | null>(null);
  const planAmount = monthlyPlan ?? Math.max(5000, Math.round(goal.monthlyBDT / 5000) * 5000);
  const monthsNeeded = planAmount > 0 && goal.remainingBDT > 0 ? Math.ceil(goal.remainingBDT / planAmount) : 0;
  const finishDate = now && monthsNeeded > 0
    ? new Date(now.getFullYear(), now.getMonth() + monthsNeeded, 1)
    : null;
  const finishLabel = finishDate
    ? finishDate.toLocaleDateString(bn ? 'bn-BD' : 'en-GB', { month: 'long', year: 'numeric' })
    : '';
  const onTrack = goal.status === 'saving' && monthsNeeded <= goal.monthsLeft;
  const intakeLabel = intake
    ? bn
      ? `${intake.type === 'winter' ? 'উইন্টার' : 'সামার'} ${formatNumber(intake.year, language)}`
      : `${intake.type === 'winter' ? 'Winter' : 'Summer'} ${intake.year}`
    : '';

  // Quick intake choices: the next winter and summer intakes from today.
  const quickOptions = ([0, 1] as const).flatMap((offset) =>
    (['summer', 'winter'] as const).map((type) => ({ type, year: (now?.getFullYear() ?? 2026) + offset }))
  ).filter((o) => {
    if (!now) return false;
    const start = new Date(o.year, o.type === 'winter' ? 9 : 3, 1);
    return start.getTime() > now.getTime();
  }).slice(0, 3);

  return (
    <section className="rounded-2xl border border-border/70 bg-card p-5 space-y-3">
      <h2 className="text-base font-bold flex items-center gap-2">
        <PiggyBank className="h-5 w-5 text-primary" />
        {bn ? 'মাসিক সঞ্চয়ের লক্ষ্য' : 'Monthly savings goal'}
      </h2>

      {!now ? (
        <p className="text-sm text-muted-foreground">{bn ? 'হিসাব করা হচ্ছে…' : 'Calculating…'}</p>
      ) : goal.status === 'done' ? (
        <p className="text-sm text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {bn
            ? 'আপনার পরিশোধিত পরিমাণ নির্বাচিত মোট বাজেটের সমান বা বেশি — আর সঞ্চয় বাকি নেই।'
            : 'What you have paid already covers your selected total — nothing left to save.'}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
              <p className="text-xs text-muted-foreground">{bn ? 'আরও লাগবে (মোট)' : 'Still needed (total)'}</p>
              <p className="text-base font-bold tabular-nums mt-0.5">
                {formatCurrency(goal.remainingBDT, 'BDT', language)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
              <p className="text-xs text-muted-foreground">
                {bn ? 'ইনটেক পর্যন্ত সময়' : 'Time until intake'}
              </p>
              <p className="text-base font-bold tabular-nums mt-0.5">
                {goal.status === 'saving'
                  ? bn
                    ? `${formatNumber(goal.monthsLeft, language)} মাস`
                    : `${goal.monthsLeft} months`
                  : '—'}
              </p>
              {intakeLabel && <p className="text-xs text-muted-foreground">{intakeLabel}</p>}
            </div>
            <div className="p-3 rounded-xl bg-primary/5 border border-primary/25">
              <p className="text-xs text-muted-foreground">{bn ? 'প্রতি মাসে সঞ্চয়' : 'Save per month'}</p>
              <p className="text-base font-bold tabular-nums mt-0.5 text-primary">
                {formatCurrency(goal.monthlyBDT, 'BDT', language)}
              </p>
            </div>
          </div>
          {goal.remainingBDT > 0 && (
            <div className="rounded-xl border border-border/60 bg-muted/30 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <label htmlFor="savings-slider" className="font-medium">
                  {bn ? 'আমি প্রতি মাসে জমাতে পারি' : 'I can save per month'}
                </label>
                <span className="font-bold tabular-nums text-primary">
                  {formatCurrency(planAmount, 'BDT', language)}
                </span>
              </div>
              <input
                id="savings-slider"
                type="range"
                min={5000}
                max={300000}
                step={5000}
                value={Math.min(300000, planAmount)}
                onChange={(e) => setMonthlyPlan(Number(e.target.value))}
                className="w-full accent-[var(--primary)] cursor-pointer"
                aria-label={bn ? 'মাসিক সঞ্চয়ের পরিমাণ' : 'Monthly saving amount'}
              />
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {bn
                  ? `এই হারে ${formatNumber(monthsNeeded, language)} মাসে (${finishLabel}) পুরো টাকা জোগাড় হবে`
                  : `At this rate you will have the full amount in ${monthsNeeded} months (${finishLabel})`}
                {goal.status === 'saving' && (
                  <span className={onTrack ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-amber-600 dark:text-amber-400 font-semibold'}>
                    {onTrack
                      ? bn ? ' — ইনটেকের আগেই হয়ে যাবে ✓' : ' — ready before intake ✓'
                      : bn ? ' — ইনটেকের জন্য আরও বাড়াতে হবে' : ' — increase it to be ready by intake'}
                  </span>
                )}
              </p>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            {goal.status === 'saving'
              ? bn
                ? `${intakeLabel} ইনটেকের আগে পুরো টাকা জোগাড় করতে প্রতি মাসে এই পরিমাণ আলাদা করে রাখুন। ব্লকড একাউন্টসহ মোট নির্বাচিত বাজেট থেকে ইতিমধ্যে পরিশোধিত টাকা বাদ দিয়ে হিসাব করা হয়েছে।`
                : `Set this aside every month to have the full amount ready before the ${intakeLabel} intake. Calculated from your selected total (including the blocked account) minus what you have already paid.`
              : bn
                ? 'নির্বাচিত ইনটেকের সময় পেরিয়ে গেছে বা ইনটেক বাছা হয়নি। নিচে থেকে পরের ইনটেক বেছে নিন, তাহলে মাসিক সঞ্চয়ের হিসাব দেখাবে।'
                : 'Your selected intake has passed or none is chosen. Pick an upcoming intake below to see the monthly saving needed.'}
          </p>
        </>
      )}

      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-muted-foreground font-medium">{bn ? 'ইনটেক:' : 'Intake:'}</span>
        {quickOptions.map((o) => {
          const isActive = intake?.type === o.type && intake?.year === o.year;
          return (
            <button
              key={`${o.type}-${o.year}`}
              onClick={() => setIntake(o)}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                isActive
                  ? 'bg-primary text-primary-foreground shadow-2xs font-semibold'
                  : 'bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              {bn
                ? `${o.type === 'winter' ? 'উইন্টার' : 'সামার'} ${formatNumber(o.year, language)}`
                : `${o.type === 'winter' ? 'Winter' : 'Summer'} ${o.year}`}
            </button>
          );
        })}
      </div>
    </section>
  );
}
