'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { UserCostItem, ExchangeRate, Scenario, TimelineIntake, Language, StoreState, UserProfile } from '@/types';
import costsData from '@/data/costs.json';
import { initializeItems, generateDeadlines, getNextUpcomingIntake, sanitizeItems, isValidAmount, applyUniAssistCount, sanitizeProfile, sanitizeUserNote, EMPTY_PROFILE } from '@/lib/budget';

const SCHEMA_VERSION = 6;
const DEFAULT_UNI_ASSIST_COUNT = 5;

function sanitizeUniAssistCount(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v)
    ? Math.max(0, Math.min(20, Math.floor(v)))
    : DEFAULT_UNI_ASSIST_COUNT;
}

function getDefaultItems(): UserCostItem[] {
  return initializeItems(costsData as any);
}

function getDefaultExchangeRate(): ExchangeRate {
  // Honest fallback until the live rate loads: label it as cached and
  // date it by when the fallback value was recorded, not "now".
  const asOf = (costsData.currency as { rateAsOf?: string }).rateAsOf;
  return {
    rate: costsData.currency.defaultRate,
    source: 'fallback-cache',
    timestamp: asOf ? Date.parse(`${asOf}T00:00:00Z`) : 0,
    bankMargin: costsData.currency.defaultBankMargin,
    manualOverride: false,
  };
}

function getDefaultIntake(): TimelineIntake {
  return getNextUpcomingIntake(new Date());
}


/**
 * Merge current seed data into persisted items: new seed items appear,
 * seed metadata (labels, ranges, sources) refreshes, and an estimate
 * the user never touched follows a changed seed default. The user's
 * own estimates, actuals, arranged flags and custom items are kept.
 */
function mergeSeedItems(persisted: UserCostItem[]): UserCostItem[] {
  const seed = getDefaultItems();
  const byId = new Map(persisted.map((i) => [i.id, i]));
  const merged = seed.map((seedItem) => {
    const existing = byId.get(seedItem.id);
    if (!existing) return seedItem;
    const untouched = existing.estimate === existing.default;
    return {
      ...seedItem,
      estimate: untouched ? seedItem.default : existing.estimate,
      actualPaid: existing.actualPaid,
      arranged: existing.arranged,
      excluded: existing.excluded === true,
      // The visitor's own note is never overwritten by seed data.
      userNote: sanitizeUserNote(existing.userNote),
      order: existing.order,
    };
  });
  const custom = persisted.filter((i) => i.isCustom && !seed.some((s) => s.id === i.id));
  return [...merged, ...custom];
}

// Safe schema migration logic
function migrateState(persistedState: any, version: number): any {
  let updatedItems = (persistedState.items || []).map((item: UserCostItem) => {
    if (item.id === 'semester-contribution') {
      return { ...item, category: 'university' };
    }
    if (item.id === 'health-insurance-travel') {
      return {
        ...item,
        labelBn: 'ট্র্যাভেল হেলথ ইন্সুরেন্স (ভিসা)',
        labelEn: 'Travel health insurance (visa)',
        category: 'visa',
      };
    }
    if (item.id === 'health-insurance-monthly') {
      return {
        ...item,
        labelBn: 'সরকারি স্বাস্থ্য বীমা (১ম মাস)',
        labelEn: 'Statutory health insurance (first month)',
        category: 'arrival',
      };
    }
    if (item.id === 'blocked-account') {
      return {
        ...item,
        noteBn: 'জার্মান ভিসার বাধ্যতামূলক তহবিল। €৯৯২ × ১২ মাস = €১১,৯০৪। প্রতি মাসে €৯৯২ করে নিজের জার্মান ব্যাংক একাউন্টে রিলিজ হবে।',
        noteEn: 'Mandatory visa living fund. €992 × 12 months = €11,904. Released monthly (€992/month) to your German checking account.',
      };
    }
    if (item.id === 'ielts') {
      const isOutdated = item.estimate === 25500 || item.estimate === 26000 || item.default === 25500;
      return {
        ...item,
        min: 31100,
        max: 31100,
        default: 31100,
        estimate: isOutdated ? 31100 : item.estimate,
        noteBn: 'ব্রিটিশ কাউন্সিল ও আইডিপি বাংলাদেশ IELTS একাডেমিক টেস্টের অফিসিয়াল ফি (৩১,১০০ টাকা)।',
        noteEn: 'Official British Council & IDP Bangladesh IELTS Academic test fee (BDT 31,100).',
        sourceUrl: 'https://www.britishcouncil.org.bd/en/exam/ielts/dates-fees-locations',
        lastVerified: '2026-11-23',
      };
    }
    return item;
  });

  if (!updatedItems || updatedItems.length === 0) {
    updatedItems = getDefaultItems();
  } else {
    updatedItems = mergeSeedItems(updatedItems);
  }

  const defaultIntake = getDefaultIntake();

  return {
    ...persistedState,
    schemaVersion: SCHEMA_VERSION,
    items: updatedItems,
    activePreset: persistedState.activePreset || 'standard',
    activeCity: persistedState.activeCity || 'berlin',
    checkedMilestones: persistedState.checkedMilestones || {},
    uniAssistCount: sanitizeUniAssistCount(persistedState.uniAssistCount),
    profile: sanitizeProfile(persistedState.profile),
    intake: persistedState.intake || defaultIntake,
    deadlines: generateDeadlines(persistedState.intake || defaultIntake, persistedState.language || 'bn'),
  };
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => {
      const initialIntake = getDefaultIntake();
      return {
        schemaVersion: SCHEMA_VERSION,
        language: 'bn' as Language,
        items: getDefaultItems(),
        exchangeRate: getDefaultExchangeRate(),
        scenarios: [],
        activeScenarioId: null,
        intake: initialIntake,
        deadlines: generateDeadlines(initialIntake, 'bn'),
        activeStep: null,
        activePreset: 'standard',
        activeCity: 'berlin',
        checkedMilestones: {},
        uniAssistCount: DEFAULT_UNI_ASSIST_COUNT,
        profile: { ...EMPTY_PROFILE },

        setLanguage: (language: Language) => {
          set({ language });
          const currentIntake = get().intake;
          if (currentIntake) {
            set({ deadlines: generateDeadlines(currentIntake, language) });
          }
        },

        setItems: (items: UserCostItem[]) => set({ items }),

        updateItem: (id: string, updates: Partial<UserCostItem>) =>
          set((state) => ({
            items: state.items.map((item) =>
              item.id === id ? { ...item, ...updates } : item
            ),
          })),

        addCustomItem: (item) =>
          set((state) => ({
            items: [
              ...state.items,
              {
                ...item,
                isCustom: true,
                arranged: false,
                estimate: item.default,
                actualPaid: null,
                order: state.items.length,
              },
            ],
          })),

        deleteItem: (id: string) =>
          set((state) => ({
            items: state.items.filter((item) => item.id !== id),
          })),

        reorderItems: (categoryId: string, startIndex: number, endIndex: number) =>
          set((state) => {
            const categoryItems = state.items
              .filter((i) => i.category === categoryId)
              .sort((a, b) => a.order - b.order);
            const otherItems = state.items.filter((i) => i.category !== categoryId);

            const [moved] = categoryItems.splice(startIndex, 1);
            categoryItems.splice(endIndex, 0, moved);

            const reordered = categoryItems.map((item, idx) => ({
              ...item,
              order: idx,
            }));

            return { items: [...otherItems, ...reordered] };
          }),

        toggleArranged: (id: string) =>
          set((state) => ({
            items: state.items.map((item) =>
              item.id === id ? { ...item, arranged: !item.arranged } : item
            ),
          })),

        toggleExcluded: (id: string) =>
          set((state) => ({
            items: state.items.map((item) =>
              item.id === id ? { ...item, excluded: !item.excluded } : item
            ),
          })),

        setUniAssistCount: (count: number) =>
          set((state) => {
            const uniAssistCount = sanitizeUniAssistCount(count);
            return {
              uniAssistCount,
              items: applyUniAssistCount(state.items, uniAssistCount),
            };
          }),

        setUserNote: (id: string, note: string) =>
          set((state) => ({
            items: state.items.map((item) =>
              item.id === id ? { ...item, userNote: sanitizeUserNote(note) } : item
            ),
          })),

        setProfile: (profile: Partial<UserProfile>) =>
          set((state) => ({
            profile: sanitizeProfile({ ...state.profile, ...profile }),
          })),

        setEstimate: (id: string, value: number) =>
          set((state) => ({
            // Hand-editing an estimate means no preset describes the plan.
            activePreset: 'custom',
            items: state.items.map((item) =>
              item.id === id
                ? { ...item, estimate: Number.isFinite(value) ? Math.max(0, value) : item.estimate }
                : item
            ),
          })),

        setActualPaid: (id: string, value: number | null) =>
          set((state) => ({
            items: state.items.map((item) =>
              item.id === id
                ? {
                    ...item,
                    actualPaid:
                      value === null ? null : Number.isFinite(value) ? Math.max(0, value) : item.actualPaid,
                  }
                : item
            ),
          })),

        setExchangeRate: (rate: Partial<ExchangeRate>) =>
          set((state) => ({
            exchangeRate: { ...state.exchangeRate, ...rate },
          })),

        setActiveStep: (step: number | null) => set({ activeStep: step }),

        setActivePreset: (preset) => set({ activePreset: preset }),

        setActiveCity: (city: string) => set({ activeCity: city }),

        toggleMilestone: (key: string) =>
          set((state) => ({
            checkedMilestones: {
              ...state.checkedMilestones,
              [key]: !state.checkedMilestones[key],
            },
          })),

        setIntake: (intake: TimelineIntake | null) => {
          if (intake) {
            const deadlines = generateDeadlines(intake, get().language);
            set({ intake, deadlines });
          } else {
            set({ intake: null, deadlines: [] });
          }
        },

        addScenario: (scenario: Scenario) =>
          set((state) => ({
            scenarios: [...state.scenarios.slice(0, 2), scenario],
          })),

        removeScenario: (id: string) =>
          set((state) => ({
            scenarios: state.scenarios.filter((s) => s.id !== id),
          })),

        resetToDefaults: () => {
          const defaultIntake = getDefaultIntake();
          set({
            items: getDefaultItems(),
            exchangeRate: getDefaultExchangeRate(),
            scenarios: [],
            activeScenarioId: null,
            intake: defaultIntake,
            deadlines: generateDeadlines(defaultIntake, get().language),
            activeStep: null,
            activePreset: 'standard',
            activeCity: 'berlin',
            checkedMilestones: {},
            uniAssistCount: DEFAULT_UNI_ASSIST_COUNT,
            profile: { ...EMPTY_PROFILE },
          });
        },

        importData: (jsonString: string): boolean => {
          try {
            const data = JSON.parse(jsonString);
            const items = sanitizeItems(data?.items);
            if (!items) return false;

            const rate = data.exchangeRate;
            const exchangeRate: ExchangeRate =
              rate && isValidAmount(rate.rate) && rate.rate > 0
                ? {
                    rate: rate.rate,
                    source: typeof rate.source === 'string' ? rate.source : 'imported',
                    timestamp: isValidAmount(rate.timestamp) ? rate.timestamp : Date.now(),
                    bankMargin: isValidAmount(rate.bankMargin) && rate.bankMargin <= 5 ? rate.bankMargin : 2,
                    manualOverride: rate.manualOverride === true,
                    manualRate: isValidAmount(rate.manualRate) ? rate.manualRate : undefined,
                  }
                : getDefaultExchangeRate();

            const intake: TimelineIntake =
              data.intake &&
              (data.intake.type === 'winter' || data.intake.type === 'summer') &&
              Number.isInteger(data.intake.year)
                ? data.intake
                : getDefaultIntake();

            const scenarios: Scenario[] = Array.isArray(data.scenarios)
              ? data.scenarios
                  .filter(
                    (s: unknown): s is Record<string, unknown> =>
                      !!s && typeof s === 'object' && typeof (s as Record<string, unknown>).id === 'string' && !!sanitizeItems((s as Record<string, unknown>).items)
                  )
                  .slice(0, 3)
                  .map((s: Record<string, unknown>) => ({
                    id: s.id as string,
                    name: typeof s.name === 'string' ? s.name : 'Scenario',
                    preset: typeof s.preset === 'string' ? s.preset : 'custom',
                    city: typeof s.city === 'string' ? s.city : 'berlin',
                    items: sanitizeItems(s.items) as UserCostItem[],
                  }))
              : [];

            set({
              items: mergeSeedItems(items),
              exchangeRate,
              scenarios,
              intake,
              deadlines: generateDeadlines(intake, get().language),
              activePreset: ['budget', 'standard', 'comfortable', 'custom'].includes(data.activePreset)
                ? data.activePreset
                : 'custom',
              activeCity: typeof data.activeCity === 'string' ? data.activeCity : 'berlin',
              checkedMilestones:
                data.checkedMilestones && typeof data.checkedMilestones === 'object'
                  ? data.checkedMilestones
                  : {},
              uniAssistCount: sanitizeUniAssistCount(data.uniAssistCount),
              profile: sanitizeProfile(data.profile),
            });
            return true;
          } catch (e) {
            console.error('Import failed:', e);
            return false;
          }
        },

        exportData: () => {
          const state = get();
          return JSON.stringify(
            {
              version: SCHEMA_VERSION,
              exportedAt: new Date().toISOString(),
              items: state.items,
              exchangeRate: state.exchangeRate,
              scenarios: state.scenarios,
              intake: state.intake,
              deadlines: state.deadlines,
              activePreset: state.activePreset,
              activeCity: state.activeCity,
              checkedMilestones: state.checkedMilestones,
              uniAssistCount: state.uniAssistCount,
              profile: state.profile,
            },
            null,
            2
          );
        },
      };
    },
    {
      name: 'germanycostbd-storage',
      version: SCHEMA_VERSION,
      storage: createJSONStorage(() => {
        if (typeof window !== 'undefined') {
          return localStorage;
        }
        return {
          getItem: () => null,
          setItem: () => {},
          removeItem: () => {},
        };
      }),
      migrate: migrateState,
      partialize: (state) => ({
        schemaVersion: state.schemaVersion,
        language: state.language,
        items: state.items,
        exchangeRate: state.exchangeRate,
        scenarios: state.scenarios,
        activeScenarioId: state.activeScenarioId,
        intake: state.intake,
        deadlines: state.deadlines,
        activeStep: state.activeStep,
        activePreset: state.activePreset,
        activeCity: state.activeCity,
        checkedMilestones: state.checkedMilestones,
        uniAssistCount: state.uniAssistCount,
        profile: state.profile,
      }),
    }
  )
);
