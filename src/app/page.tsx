'use client';

import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { decodeShareState, formatCurrency, formatDateLocalized } from '@/lib/utils';
import { calculateBudget, getEffectiveRate, isRetainedFund } from '@/lib/budget';
import costsData from '@/data/costs.json';

import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { HeroSection } from '@/components/hero/HeroSection';
import { JourneyStepper } from '@/components/stepper/JourneyStepper';
import { CostList } from '@/components/costs/CostList';
import { BudgetCharts } from '@/components/charts/BudgetCharts';
import { ScenarioCompare } from '@/components/scenarios/ScenarioCompare';
import { TimelineView } from '@/components/timeline/TimelineView';
import { SmartInsights } from '@/components/insights/SmartInsights';
import { ExportShare } from '@/components/export/ExportShare';
import { SavingsGoal } from '@/components/overview/SavingsGoal';
import { TrustFaq } from '@/components/overview/TrustFaq';
import { ProfileBanner } from '@/components/profile/ProfileSection';
import { MiniSummaryBar } from '@/components/costs/MiniSummaryBar';
import { StickySummarySidebar } from '@/components/layout/StickySummarySidebar';
import { AlertCircle, BarChart3, CheckSquare, Layers, Calendar } from 'lucide-react';

const PRE_SHARE_BACKUP_KEY = 'germanycostbd-pre-share-backup';

function isValidAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export default function HomePage() {
  const t = useT();
  const { items, exchangeRate, language, profile, intake, activeCity } = useStore();
  const [activeTab, setActiveTab] = useState<'overview' | 'checklist' | 'scenarios' | 'timeline'>('overview');
  const [isSharedMode, setIsSharedMode] = useState(false);
  const [printDate, setPrintDate] = useState<string>('');

  useEffect(() => {
    // Generate date only on client to avoid Next.js hydration/prerender mismatch
    setPrintDate(formatDateLocalized(new Date().toISOString(), language));
  }, [language]);

  // Check URL hash for shared configuration or initial tab on mount.
  // Shared plans are an overlay: the visitor's own planner is backed up
  // first and restored on exit (or on the next non-share visit if the
  // tab was closed while viewing a shared plan).
  useEffect(() => {
    const hash = window.location.hash;
    const state = useStore.getState();

    if (hash.startsWith('#share=')) {
      const decoded: any = decodeShareState(hash.replace('#share=', ''));
      if (decoded && Array.isArray(decoded.items)) {
        if (!window.localStorage.getItem(PRE_SHARE_BACKUP_KEY)) {
          window.localStorage.setItem(
            PRE_SHARE_BACKUP_KEY,
            JSON.stringify({ items: state.items, exchangeRate: state.exchangeRate, uniAssistCount: state.uniAssistCount })
          );
        }
        setIsSharedMode(true);
        state.setItems(
          state.items.map((it) => {
            const sharedItem = decoded.items.find((si: any) => si?.id === it.id);
            if (!sharedItem) return it;
            return {
              ...it,
              estimate: isValidAmount(sharedItem.estimate) ? sharedItem.estimate : it.estimate,
              actualPaid:
                sharedItem.actualPaid === null || isValidAmount(sharedItem.actualPaid)
                  ? sharedItem.actualPaid
                  : it.actualPaid,
              arranged: typeof sharedItem.arranged === 'boolean' ? sharedItem.arranged : it.arranged,
              excluded: typeof sharedItem.excluded === 'boolean' ? sharedItem.excluded : it.excluded,
              userNote: typeof sharedItem.userNote === 'string' ? sharedItem.userNote.slice(0, 500) : undefined,
            };
          })
        );
        if (Number.isInteger(decoded.uniAssistCount) && decoded.uniAssistCount >= 0 && decoded.uniAssistCount <= 20) {
          useStore.setState({ uniAssistCount: decoded.uniAssistCount });
        }
        if (isValidAmount(decoded.rate) && decoded.rate > 0) {
          state.setExchangeRate({
            rate: decoded.rate,
            bankMargin:
              isValidAmount(decoded.margin) && decoded.margin <= 5
                ? decoded.margin
                : state.exchangeRate.bankMargin,
            manualOverride: false,
            source: 'shared-plan',
            timestamp: isValidAmount(decoded.createdAt) ? decoded.createdAt : Date.now(),
          });
        }
      }
    } else {
      const backup = window.localStorage.getItem(PRE_SHARE_BACKUP_KEY);
      if (backup) {
        try {
          const parsed = JSON.parse(backup);
          if (Array.isArray(parsed.items)) state.setItems(parsed.items);
          if (parsed.exchangeRate) state.setExchangeRate(parsed.exchangeRate);
          if (Number.isInteger(parsed.uniAssistCount)) useStore.setState({ uniAssistCount: parsed.uniAssistCount });
        } catch {
          // Corrupt backup: drop it rather than block the planner.
        }
        window.localStorage.removeItem(PRE_SHARE_BACKUP_KEY);
      }
      if (hash === '#checklist') {
        setActiveTab('checklist');
      } else if (hash === '#scenarios') {
        setActiveTab('scenarios');
      } else if (hash === '#timeline') {
        setActiveTab('timeline');
      }
    }
  }, []);

  const exitSharedMode = () => {
    const state = useStore.getState();
    const backup = window.localStorage.getItem(PRE_SHARE_BACKUP_KEY);
    if (backup) {
      try {
        const parsed = JSON.parse(backup);
        if (Array.isArray(parsed.items)) state.setItems(parsed.items);
        if (parsed.exchangeRate) state.setExchangeRate(parsed.exchangeRate);
        if (Number.isInteger(parsed.uniAssistCount)) useStore.setState({ uniAssistCount: parsed.uniAssistCount });
      } catch {
        // Corrupt backup: drop it rather than block the planner.
      }
      window.localStorage.removeItem(PRE_SHARE_BACKUP_KEY);
    }
    window.location.hash = '';
    setIsSharedMode(false);
  };

  const effectiveRate = getEffectiveRate(
    exchangeRate.manualOverride ? (exchangeRate.manualRate || exchangeRate.rate) : exchangeRate.rate,
    exchangeRate.bankMargin
  );

  const budget = calculateBudget(items, effectiveRate, 0, costsData.categories as any[]);

  const handleTabChange = (tabId: string) => {
    if (['overview', 'checklist', 'scenarios', 'timeline'].includes(tabId)) {
      setActiveTab(tabId as any);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Keyboard shortcuts: 1-4 switch tabs (ignored while typing)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tabs = ['overview', 'checklist', 'scenarios', 'timeline'];
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx >= 0) handleTabChange(tabs[idx]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navTabs = [
    { id: 'overview', label: t('navOverview'), icon: BarChart3 },
    { id: 'checklist', label: t('navChecklist'), icon: CheckSquare },
    { id: 'scenarios', label: t('navScenarios'), icon: Layers },
    { id: 'timeline', label: t('navTimeline'), icon: Calendar },
  ];

  // Partition items for print report
  const sunkItems = items.filter(it => !it.excluded && !isRetainedFund(it));
  const retainedItems = items.filter(it => !it.excluded && isRetainedFund(it));

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground antialiased selection:bg-primary/20">
      <Header activeTab={activeTab} onTabChange={handleTabChange} />

      {/* Shared Read-Only Notification Banner */}
      {isSharedMode && (
        <div className="bg-blue-600 text-white text-xs py-2 px-4 text-center font-medium flex items-center justify-center gap-2 print:hidden">
          <AlertCircle className="h-4 w-4" />
          <span>
            {language === 'bn'
              ? 'আপনি একটি শেয়ার করা বাজেট পরিকল্পনা দেখছেন (রিড-অনলি মোড)।'
              : 'You are viewing a shared budget plan (Read-only view).'}
          </span>
          <button
            onClick={exitSharedMode}
            className="underline ml-2 hover:opacity-80"
          >
            {language === 'bn' ? 'আমার ডেটায় ফিরুন' : 'Exit to my planner'}
          </button>
        </div>
      )}

      {/* =========================================================================
          PRINT-ONLY REPORT (Hidden on screen, renders cleanly in PDF / Print)
          P0 Requirement 2 & 7: 2-Group split + hidden on screen
         ========================================================================= */}
      <div className="hidden print:block p-8 text-black space-y-6">
        <div className="border-b pb-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-extrabold tracking-tight">GermanyCostBD</h1>
            <span className="text-xs text-gray-500">germanycostbd-omega.vercel.app</span>
          </div>
          <p className="text-sm font-semibold text-gray-700 mt-1">
            {language === 'bn' ? 'উচ্চশিক্ষা খরচ পরিকল্পনা ও প্রস্তুতি রিপোর্ট' : 'Study Abroad Cost Report & Budget Breakdown'}
          </p>
          <p className="text-xs text-gray-500 mt-0.5">
            {language === 'bn' ? 'তৈরির তারিখ' : 'Generated'}: {printDate}
          </p>
          {(profile.name || profile.university || profile.programme || profile.aboutPlan) && (
            <div className="mt-2 text-xs text-gray-700 space-y-0.5">
              {profile.name && <p className="font-bold text-sm text-gray-900">{profile.name}</p>}
              {(profile.university || profile.programme) && (
                <p>{[profile.university, profile.programme].filter(Boolean).join(' — ')}</p>
              )}
              <p>
                {intake && `${language === 'bn' ? (intake.type === 'winter' ? 'উইন্টার' : 'সামার') : intake.type === 'winter' ? 'Winter' : 'Summer'} ${intake.year}`}
                {intake && activeCity ? ' · ' : ''}
                {activeCity && (costsData.cityAdjustments as any)[activeCity]
                  ? (language === 'bn' ? (costsData.cityAdjustments as any)[activeCity].labelBn : (costsData.cityAdjustments as any)[activeCity].labelEn)
                  : activeCity}
              </p>
              {profile.aboutPlan && <p className="whitespace-pre-wrap">{profile.aboutPlan}</p>}
            </div>
          )}
        </div>

        {/* 2-Group Summary Cards in Print */}
        <div className="grid grid-cols-3 gap-4 p-4 border border-gray-300 rounded-lg bg-gray-50">
          <div>
            <p className="text-xs font-bold text-gray-600 uppercase">{t('sunkFundsLabel')}</p>
            <p className="text-xl font-bold tabular-nums text-gray-900 mt-0.5">
              {formatCurrency(budget.sunkSelectedBDT, 'BDT', language)}
            </p>
            <p className="text-xs text-gray-500">
              {t('range')}: {formatCurrency(budget.sunkMinBDT, 'BDT', language)} – {formatCurrency(budget.sunkMaxBDT, 'BDT', language)}
            </p>
          </div>

          <div>
            <p className="text-xs font-bold text-gray-600 uppercase">{t('retainedFundsLabel')}</p>
            <p className="text-xl font-bold tabular-nums text-emerald-800 mt-0.5">
              {formatCurrency(budget.retainedSelectedBDT, 'BDT', language)}
            </p>
            <p className="text-xs text-gray-500">{t('retainedFundsDesc')}</p>
          </div>

          <div>
            <p className="text-xs font-bold text-gray-600 uppercase">{t('combinedTotal')}</p>
            <p className="text-xl font-bold tabular-nums text-blue-900 mt-0.5">
              {formatCurrency(budget.totalSelectedBDT, 'BDT', language)}
            </p>
            <p className="text-xs text-gray-500">
              {t('arranged')}: {budget.arrangedCount}/{budget.totalCount} ({Math.round((budget.arrangedCount / budget.totalCount) * 100)}%)
            </p>
            {budget.totalActualBDT > 0 && (
              <p className="text-xs font-semibold text-gray-700">
                {language === 'bn' ? 'এখন পর্যন্ত প্রকৃত খরচ' : 'Actual paid so far'}: {formatCurrency(budget.totalActualBDT, 'BDT', language)}
              </p>
            )}
          </div>
        </div>

        {/* Group 1: Non-recoverable Costs Table */}
        <div className="space-y-2">
          <h2 className="text-base font-bold text-gray-900 border-b pb-1">
            ১. {t('sunkFundsLabel')} ({t('sunkFundsDesc')})
          </h2>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-gray-300 bg-gray-100">
                <th className="py-1.5 px-2">{language === 'bn' ? 'খরচের খাত' : 'Item'}</th>
                <th className="py-1.5 px-2">{language === 'bn' ? 'ক্যাটাগরি' : 'Category'}</th>
                <th className="py-1.5 px-2 text-right">{language === 'bn' ? 'আনুমানিক' : 'Estimate'}</th>
                <th className="py-1.5 px-2 text-right">{language === 'bn' ? 'প্রকৃত খরচ' : 'Actual'}</th>
                <th className="py-1.5 px-2 text-right">{language === 'bn' ? 'বিডিটি সমতুল্য' : 'BDT Eq.'}</th>
                <th className="py-1.5 px-2 text-center">{language === 'bn' ? 'অবস্থা' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              {sunkItems.map((item) => (
                <tr key={item.id} className="border-b border-gray-200">
                  <td className="py-1.5 px-2 font-medium">
                    {language === 'bn' ? item.labelBn : item.labelEn}
                    {item.userNote?.trim() && (
                      <span className="block font-normal text-gray-500 whitespace-pre-wrap">
                        {language === 'bn' ? 'আমার নোট: ' : 'My note: '}{item.userNote}
                      </span>
                    )}
                  </td>
                  <td className="py-1.5 px-2 text-gray-600 capitalize">{item.category}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums text-gray-500">{formatCurrency(item.estimate, item.currency, language)}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums font-semibold">
                    {item.actualPaid !== null ? formatCurrency(item.actualPaid, item.currency, language) : '—'}
                  </td>
                  <td className="py-1.5 px-2 text-right tabular-nums font-semibold">
                    {formatCurrency(item.currency === 'BDT' ? (item.actualPaid ?? item.estimate) : (item.actualPaid ?? item.estimate) * effectiveRate, 'BDT', language)}
                  </td>
                  <td className="py-1.5 px-2 text-center text-xs">
                    {item.arranged ? (language === 'bn' ? 'সংগৃহীত' : 'Arranged') : (language === 'bn' ? 'অপেক্ষমাণ' : 'Pending')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Group 2: Retained Funds Table */}
        <div className="space-y-2 pt-4">
          <h2 className="text-base font-bold text-gray-900 border-b pb-1">
            ২. {t('retainedFundsLabel')} ({t('retainedFundsDesc')})
          </h2>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-gray-300 bg-gray-100">
                <th className="py-1.5 px-2">{language === 'bn' ? 'খাত' : 'Item'}</th>
                <th className="py-1.5 px-2">{language === 'bn' ? 'ক্যাটাগরি' : 'Category'}</th>
                <th className="py-1.5 px-2 text-right">{language === 'bn' ? 'আনুমানিক' : 'Estimate'}</th>
                <th className="py-1.5 px-2 text-right">{language === 'bn' ? 'প্রকৃত খরচ' : 'Actual'}</th>
                <th className="py-1.5 px-2 text-right">{language === 'bn' ? 'বিডিটি সমতুল্য' : 'BDT Eq.'}</th>
                <th className="py-1.5 px-2 text-center">{language === 'bn' ? 'অবস্থা' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              {retainedItems.map((item) => (
                <tr key={item.id} className="border-b border-gray-200">
                  <td className="py-1.5 px-2 font-medium">
                    {language === 'bn' ? item.labelBn : item.labelEn}
                    {item.userNote?.trim() && (
                      <span className="block font-normal text-gray-500 whitespace-pre-wrap">
                        {language === 'bn' ? 'আমার নোট: ' : 'My note: '}{item.userNote}
                      </span>
                    )}
                  </td>
                  <td className="py-1.5 px-2 text-gray-600 capitalize">{item.category}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums text-gray-500">{formatCurrency(item.estimate, item.currency, language)}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums font-semibold">
                    {item.actualPaid !== null ? formatCurrency(item.actualPaid, item.currency, language) : '—'}
                  </td>
                  <td className="py-1.5 px-2 text-right tabular-nums font-semibold">
                    {formatCurrency(item.currency === 'BDT' ? (item.actualPaid ?? item.estimate) : (item.actualPaid ?? item.estimate) * effectiveRate, 'BDT', language)}
                  </td>
                  <td className="py-1.5 px-2 text-center text-xs">
                    {item.arranged ? (language === 'bn' ? 'সংগৃহীত' : 'Arranged') : (language === 'bn' ? 'অপেক্ষমাণ' : 'Pending')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pt-4 border-t text-xs text-gray-500 flex justify-between items-center">
          <span>{t('footerDisclaimer')}</span>
          <span>€1 = ৳{effectiveRate.toFixed(2)}</span>
        </div>
      </div>

      {/* =========================================================================
          SCREEN MAIN INTERFACE
         ========================================================================= */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 space-y-6 print:hidden">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold">
            {language === 'bn'
              ? 'জার্মানিতে পড়াশোনার খরচ পরিকল্পনা'
              : 'Study in Germany Cost Planner'}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            {language === 'bn'
              ? 'বাংলাদেশ থেকে জার্মানিতে উচ্চশিক্ষার অফেরতযোগ্য খরচ, ব্লকড একাউন্ট (€১১,৯০৪) ও ভিসা প্রস্তুতির সম্পূর্ণ হিসাব — লাইভ EUR/BDT রেটসহ।'
              : 'Full cost breakdown for Bangladeshi students heading to Germany: non-recoverable fees, the €11,904 blocked account, and visa preparation — with live EUR/BDT rates.'}
          </p>
        </div>

        <ProfileBanner />
        {/* Mobile-Only Tab Bar (Desktop uses Header navigation) */}
        <div className="md:hidden flex items-center justify-start overflow-x-auto no-scrollbar gap-1.5 p-1 bg-muted/60 border border-border/60 rounded-xl">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-background text-foreground shadow-2xs border border-border/80'
                    : 'text-muted-foreground hover:text-foreground hover:bg-background/50'
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? 'text-primary' : 'text-muted-foreground'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: OVERVIEW (Hero, 2-group budget charts, smart insights, export) */}
        {activeTab === 'overview' && (
          <div className="space-y-6 animate-in fade-in-50 duration-200">
            <HeroSection />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-6">
                <BudgetCharts
                  onCategorySelect={(step) => {
                    setActiveTab('checklist');
                    setTimeout(() => {
                      document
                        .getElementById(`step-${step}`)
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 80);
                  }}
                />
                <SmartInsights />
                <SavingsGoal />
                <section className="rounded-2xl border border-border/70 bg-card p-5 space-y-2 text-sm leading-relaxed">
                  <h2 className="text-base font-bold">
                    {language === 'bn' ? 'কীভাবে হিসাব করা হয়' : 'How the estimate works'}
                  </h2>
                  <p className="text-muted-foreground text-xs sm:text-sm">
                    {language === 'bn'
                      ? 'খরচ দুই ভাগে দেখানো হয়: অফেরতযোগ্য খরচ (IELTS, uni-assist, ভিসা ফি, বিমান টিকেট ইত্যাদি) এবং নিজের তহবিল (ব্লকড একাউন্ট €১১,৯০৪ ও বাসার জামানত), যা জার্মানিতে প্রতি মাসে ফেরত পাওয়া যায়। ইউরো খরচ লাইভ EUR/BDT রেট ও ব্যাংক মার্জিন দিয়ে টাকায় রূপান্তর করা হয়। প্রতিটি খাতের উৎস ও শেষ যাচাইয়ের তারিখ চেকলিস্টে দেওয়া আছে।'
                      : 'Costs are split into non-recoverable fees (IELTS, uni-assist, visa fee, flight, etc.) and funds you still own (the €11,904 blocked account and housing deposit), which are released back to you monthly in Germany. Euro amounts convert at the live EUR/BDT rate plus your bank margin. Each item in the checklist shows its source and last-verified date.'}
                  </p>
                </section>
                <TrustFaq />
              </div>
              <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20 self-start">
                <ExportShare />
              </aside>
            </div>
          </div>
        )}

        {/* Tab 2: CHECKLIST (Journey stepper + Category accordions + Search & Filter) */}
        {activeTab === 'checklist' && (
          <div className="space-y-6 animate-in fade-in-50 duration-200">
            <JourneyStepper />
            
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-6">
                <CostList />
              </div>
              <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20 self-start">
                <StickySummarySidebar />
                <ExportShare />
              </aside>
            </div>
          </div>
        )}

        {/* Tab 3: PLAN & COMPARE (Scenarios, City selector, target intake) */}
        {activeTab === 'scenarios' && (
          <div className="space-y-6 animate-in fade-in-50 duration-200">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-6">
                <ScenarioCompare />
              </div>
              <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20 self-start">
                <StickySummarySidebar />
                <ExportShare />
              </aside>
            </div>
          </div>
        )}

        {/* Tab 4: TIMELINE (Deadlines, status, calendar export) */}
        {activeTab === 'timeline' && (
          <div className="space-y-6 animate-in fade-in-50 duration-200">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-6">
                <TimelineView />
              </div>
              <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20 self-start">
                <StickySummarySidebar />
                <ExportShare />
              </aside>
            </div>
          </div>
        )}
      </main>

      <Footer />
      <MiniSummaryBar />
    </div>
  );
}
