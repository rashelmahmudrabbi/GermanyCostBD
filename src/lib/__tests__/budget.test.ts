import { describe, it, expect } from 'vitest';
import {
  convertToBDT,
  convertToEUR,
  getEffectiveRate,
  calculateBudget,
  initializeItems,
  applyScenario,
  generateDeadlines,
  generateICS,
  generateInsights,
  getNextUpcomingIntake,
  sanitizeItems,
  uniAssistFees,
  applyUniAssistCount,
  computeSavingsGoal,
  sanitizeUserNote,
  sanitizeProfile,
  EMPTY_PROFILE,
} from '../budget';
import {
  formatCurrency,
  toBanglaDigits,
  extractDomain,
  getFreshnessStatus,
  isRetainedFund,
  encodeShareState,
  decodeShareState,
  parseAmountInput,
} from '../utils';
import costsData from '../../data/costs.json';
import { UserCostItem, BudgetSummary } from '@/types';

describe('Budget Calculation Engine', () => {
  describe('Exchange Rate Calculations', () => {
    it('correctly calculates effective rate with bank margin', () => {
      // 120 with 2% margin = 120 * 1.02 = 122.4
      const effectiveRate = getEffectiveRate(120, 2);
      expect(effectiveRate).toBeCloseTo(122.4, 2);
    });

    it('converts EUR to BDT correctly', () => {
      // 100 EUR at rate 125 with 0% margin = 12,500 BDT
      expect(convertToBDT(100, 'EUR', 125, 0)).toBe(12500);

      // 100 EUR at rate 125 with 2% margin = 125 * 1.02 * 100 = 12,750 BDT
      expect(convertToBDT(100, 'EUR', 125, 2)).toBeCloseTo(12750, 1);

      // BDT amount should not change
      expect(convertToBDT(5000, 'BDT', 125, 2)).toBe(5000);
    });

    it('converts BDT to EUR correctly', () => {
      // 12,500 BDT at rate 125 with 0% margin = 100 EUR
      expect(convertToEUR(12500, 125, 0)).toBe(100);
    });
  });

  describe('Item Initialization & Budget Aggregation', () => {
    it('initializes user items from seed costs data', () => {
      const items = initializeItems(costsData as any);
      expect(items.length).toBe(costsData.items.length);
      expect(items[0]).toHaveProperty('arranged', false);
      expect(items[0]).toHaveProperty('estimate');
      expect(items[0].estimate).toBe(items[0].default);
    });

    it('accurately splits budget into non-recoverable costs vs retained funds', () => {
      const sampleCategories = [
        { id: 'visa', step: 2 },
        { id: 'blocked-account', step: 2 },
      ];

      const sampleItems: UserCostItem[] = [
        {
          id: 'visa-fee',
          category: 'visa',
          labelBn: 'ভিসা ফি',
          labelEn: 'Visa fee',
          currency: 'EUR',
          min: 75,
          max: 75,
          default: 75,
          estimate: 75,
          actualPaid: 75,
          arranged: true,
          type: 'fee',
          noteBn: '',
          noteEn: '',
          sourceUrl: 'https://dhaka.diplo.de',
          lastVerified: '2026-11-20',
          order: 0,
        },
        {
          id: 'blocked-account',
          category: 'blocked-account',
          labelBn: 'ব্লকড একাউন্ট ফান্ড',
          labelEn: 'Blocked account funds',
          currency: 'EUR',
          min: 11904,
          max: 11904,
          default: 11904,
          estimate: 11904,
          actualPaid: null,
          arranged: false,
          type: 'released-monthly',
          noteBn: '',
          noteEn: '',
          sourceUrl: 'https://www.auswaertiges-amt.de',
          lastVerified: '2026-11-20',
          order: 1,
        },
      ];

      // Rate: 100 BDT/EUR
      const summary = calculateBudget(sampleItems, 100, 0, sampleCategories);

      // Blocked amount is in retained funds (11,904 EUR * 100 = 1,190,400 BDT)
      expect(summary.retainedSelectedBDT).toBe(1190400);

      // Visa fee is non-recoverable (75 EUR * 100 = 7,500 BDT)
      expect(summary.sunkSelectedBDT).toBe(7500);

      // Combined total = 1,197,900 BDT
      expect(summary.totalSelectedBDT).toBe(1197900);
    });

    it('correctly identifies retained funds vs sunk costs', () => {
      expect(isRetainedFund('blocked-account')).toBe(true);
      expect(isRetainedFund('housing-deposit')).toBe(true);
      expect(isRetainedFund('uni-assist-first')).toBe(false);
      expect(isRetainedFund('flight-ticket')).toBe(false);
      expect(isRetainedFund('visa-fee')).toBe(false);
    });
  });

  describe('Scenario Multipliers & City Adjustments', () => {
    it('applies preset multiplier and city adjustments to housing & living items', () => {
      const sampleItems: UserCostItem[] = [
        {
          id: 'housing-deposit',
          category: 'housing-ticket',
          labelBn: 'ভাড়া',
          labelEn: 'Deposit',
          currency: 'EUR',
          min: 500,
          max: 1000,
          default: 800,
          estimate: 800,
          actualPaid: null,
          arranged: false,
          type: 'refundable',
          noteBn: '',
          noteEn: '',
          sourceUrl: '',
          lastVerified: '',
          order: 0,
        },
        {
          id: 'passport',
          category: 'preparation',
          labelBn: 'পাসপোর্ট',
          labelEn: 'Passport',
          currency: 'BDT',
          min: 3000,
          max: 6000,
          default: 4000,
          estimate: 4000,
          actualPaid: null,
          arranged: false,
          type: 'fee',
          noteBn: '',
          noteEn: '',
          sourceUrl: '',
          lastVerified: '',
          order: 1,
        },
      ];

      // Multiplier 1.25, city adjustment for rent: 1.20
      const adjusted = applyScenario(sampleItems, 1.25, {
        rentMultiplier: 1.20,
        livingMultiplier: 1.10,
      });

      // Passport: 4000 * 1.25 = 5000 (not affected by city rent)
      expect(adjusted.find((i) => i.id === 'passport')?.estimate).toBe(5000);

      // Housing deposit: 800 * 1.25 * 1.20 = 1200
      expect(adjusted.find((i) => i.id === 'housing-deposit')?.estimate).toBe(1200);
    });
  });

  describe('Timeline & Dynamic Intake Engine', () => {
    it('dynamically computes next upcoming intake without showing past dates', () => {
      // In November 2026, the next intake is Summer 2027 (starts April 2027)
      const novDate = new Date(2026, 10, 20);
      const nextIntakeNov = getNextUpcomingIntake(novDate);
      expect(nextIntakeNov.type).toBe('summer');
      expect(nextIntakeNov.year).toBe(2027);

      // In March 2027, the next intake is Winter 2027 (starts October 2027)
      const marDate = new Date(2027, 2, 10);
      const nextIntakeMar = getNextUpcomingIntake(marDate);
      expect(nextIntakeMar.type).toBe('winter');
      expect(nextIntakeMar.year).toBe(2027);
    });

    it('generates deadlines for winter intake starting October', () => {
      const deadlines = generateDeadlines({ type: 'winter', year: 2026 }, 'en');
      expect(deadlines.length).toBeGreaterThan(0);
      const arrival = deadlines.find((d) => d.id === 'arrive');
      expect(arrival?.date.getMonth()).toBe(9); // 0-indexed: 9 = October
      expect(arrival?.date.getFullYear()).toBe(2026);
    });

    it('generates standard RFC 5545 ICS calendar content', () => {
      const sample = [
        { labelBn: 'IELTS পরীক্ষা', labelEn: 'IELTS Exam', date: new Date(2026, 4, 15) },
      ];
      const ics = generateICS(sample, 'en');
      expect(ics).toContain('BEGIN:VCALENDAR');
      expect(ics).toContain('VERSION:2.0');
      expect(ics).toContain('SUMMARY:IELTS Exam');
      expect(ics).toContain('END:VCALENDAR');
    });
  });

  describe('Formatting & Locales (P0 Consistency)', () => {
    it('formats BDT with Bengali digits and South Asian lakh grouping in bn', () => {
      const formatted = formatCurrency(1525000, 'BDT', 'bn');
      // Must contain Bengali currency symbol ৳ and Bengali digits
      expect(formatted).toContain('৳');
      expect(formatted).toContain('১৫,২৫,০০০');
    });

    it('formats BDT with Latin digits and standard notation in en', () => {
      const formatted = formatCurrency(1525000, 'BDT', 'en');
      expect(formatted).toContain('৳');
      expect(formatted).toContain('15,25,000');
    });

    it('converts Latin numbers to Bengali digits accurately', () => {
      expect(toBanglaDigits('0123456789')).toBe('০১২৩৪৫৬৭৮৯');
      expect(toBanglaDigits(42)).toBe('৪২');
    });

    it('extracts clean domain from source URLs', () => {
      expect(extractDomain('https://www.daad.de/en/study-and-research/')).toBe('daad.de');
      expect(extractDomain('https://dhaka.diplo.de/bd-en/service/visa')).toBe('dhaka.diplo.de');
      expect(extractDomain('')).toBe('');
    });

    it('evaluates freshness status correctly (<30d fresh, <90d moderate, >90d stale)', () => {
      const now = new Date();
      const freshDate = new Date(now.getTime() - 10 * 24 * 3600 * 1000).toISOString();
      const recentDate = new Date(now.getTime() - 45 * 24 * 3600 * 1000).toISOString();
      const staleDate = new Date(now.getTime() - 120 * 24 * 3600 * 1000).toISOString();

      expect(getFreshnessStatus(freshDate).status).toBe('fresh');
      expect(getFreshnessStatus(recentDate).status).toBe('moderate');
      expect(getFreshnessStatus(staleDate).status).toBe('stale');
    });
  });

  describe('Smart Insights Generation', () => {
    it('generates meaningful Bangla and English insights comparing like-with-like', () => {
      const mockSummary: BudgetSummary = {
        totalMin: 1500000,
        totalMax: 2000000,
        totalSelected: 2200000,
        totalActual: 500000,
        totalMinBDT: 1500000,
        totalMaxBDT: 2000000,
        totalSelectedBDT: 2200000,
        totalActualBDT: 500000,
        sunkMinBDT: 400000,
        sunkMaxBDT: 600000,
        sunkSelectedBDT: 700000,
        sunkActualBDT: 150000,
        retainedMinBDT: 1100000,
        retainedMaxBDT: 1400000,
        retainedSelectedBDT: 1500000,
        retainedActualBDT: 350000,
        byCategory: {},
        arrangedCount: 5,
        totalCount: 15,
        completedSteps: [],
      };

      const bnInsights = generateInsights(mockSummary, 128, 2, 'bn');
      expect(bnInsights.length).toBeGreaterThan(0);
      expect(bnInsights.some((msg) => msg.includes('তহবিল') || msg.includes('বেশি') || msg.includes('প্রস্তুত'))).toBe(true);

      const enInsights = generateInsights(mockSummary, 128, 2, 'en');
      expect(enInsights.length).toBeGreaterThan(0);
      expect(enInsights.some((msg) => msg.includes('own money') || msg.includes('baseline') || msg.includes('available cash'))).toBe(true);
    });
  });

  describe('Share Link Encoding', () => {
    it('round-trips through URL-safe base64 without +, / or =', () => {
      const state = { items: [{ id: 'ielts', estimate: 31100, actualPaid: null, arranged: true }], rate: 134.48 };
      const encoded = encodeShareState(state);
      expect(encoded).not.toMatch(/[+/=]/);
      expect(decodeShareState(encoded)).toEqual(state);
    });

    it('still decodes older plain-base64 share links', () => {
      const state = { items: [], rate: 128.5 };
      const legacy = btoa(encodeURIComponent(JSON.stringify(state)));
      expect(decodeShareState(legacy)).toEqual(state);
    });

    it('returns null for corrupt share payloads', () => {
      expect(decodeShareState('not-a-valid-payload!!!')).toBeNull();
    });
  });

  describe('P1 fixes', () => {
    it('presets never scale fixed fees, custom or arranged items', () => {
      const items = initializeItems(costsData as any);
      const custom = { ...items[0], id: 'custom-1', isCustom: true, estimate: 9999 };
      const arranged = { ...items.find((i) => i.id === 'flight-ticket')!, arranged: true, estimate: 60000 };
      const input = items.map((i) => (i.id === 'flight-ticket' ? arranged : i)).concat(custom);
      const adjusted = applyScenario(input, 0.85);
      expect(adjusted.find((i) => i.id === 'ielts')?.estimate).toBe(31100);
      expect(adjusted.find((i) => i.id === 'uni-assist-first')?.estimate).toBe(75);
      expect(adjusted.find((i) => i.id === 'visa-fee')?.estimate).toBe(75);
      expect(adjusted.find((i) => i.id === 'blocked-account')?.estimate).toBe(11904);
      expect(adjusted.find((i) => i.id === 'custom-1')?.estimate).toBe(9999);
      expect(adjusted.find((i) => i.id === 'flight-ticket')?.estimate).toBe(60000);
      // Flexible items still scale from their default.
      expect(adjusted.find((i) => i.id === 'ielts-prep')?.estimate).toBe(Math.round(15000 * 0.85));
    });

    it('marks past milestones overdue even for a future intake', () => {
      const deadlines = generateDeadlines({ type: 'summer', year: 2027 }, 'en', new Date(2026, 11, 16));
      const ielts = deadlines.find((d) => d.id === 'ielts-prep');
      expect(ielts?.status).toBe('overdue');
      const arrive = deadlines.find((d) => d.id === 'arrive');
      expect(arrive?.status).toBe('upcoming');
    });

    it('ICS uses next-day DTEND, deterministic UID and escaping', () => {
      const sample = [
        { id: 'ielts-prep', labelBn: 'পরীক্ষা', labelEn: 'IELTS, visa; docs', date: new Date(2026, 4, 15) },
      ];
      const ics = generateICS(sample, 'en');
      expect(ics).toContain('DTSTART;VALUE=DATE:20260515');
      expect(ics).toContain('DTEND;VALUE=DATE:20260516');
      expect(ics).toContain('UID:ielts-prep-20260515@germanycostbd-omega.vercel.app');
      expect(ics).toContain('SUMMARY:IELTS\\, visa\\; docs');
      expect(generateICS(sample, 'en')).toContain('UID:ielts-prep-20260515@');
    });

    it('parses Bangla digits and rejects negatives', () => {
      expect(parseAmountInput('৩১,১০০')).toBe(31100);
      expect(parseAmountInput('-500')).toBe(0);
      expect(parseAmountInput('')).toBeNull();
      expect(parseAmountInput('abc')).toBeNull();
      expect(parseAmountInput('1,50,000')).toBe(150000);
    });

    it('sanitizeItems rejects malformed imports', () => {
      expect(sanitizeItems('nope')).toBeNull();
      expect(sanitizeItems([])).toBeNull();
      expect(sanitizeItems([{ id: 'x' }])).toBeNull();
      const good = sanitizeItems(initializeItems(costsData as any));
      expect(good?.length).toBe(costsData.items.length);
    });
  });

  describe('P2 improvements', () => {
    it('excluded items count in no totals, counts or progress', () => {
      const items = initializeItems(costsData as any);
      const cats = costsData.categories as any[];
      const base = calculateBudget(items, 100, 0, cats);
      const withExcluded = items.map((i) =>
        i.id === 'ielts' ? { ...i, excluded: true, arranged: true, actualPaid: 31100 } : i
      );
      const summary = calculateBudget(withExcluded, 100, 0, cats);
      expect(summary.sunkSelectedBDT).toBe(base.sunkSelectedBDT - 31100);
      expect(summary.sunkMinBDT).toBe(base.sunkMinBDT - 31100);
      expect(summary.sunkActualBDT).toBe(base.sunkActualBDT);
      expect(summary.totalCount).toBe(base.totalCount - 1);
      expect(summary.arrangedCount).toBe(base.arrangedCount);
      expect(summary.byCategory['preparation'].selectedBDT).toBe(
        base.byCategory['preparation'].selectedBDT - 31100
      );
      // Presets must not scale excluded items either.
      const scaled = applyScenario(withExcluded, 1.25);
      expect(scaled.find((i) => i.id === 'ielts-prep')?.estimate).toBe(Math.round(15000 * 1.25));
      const excludedPrep = withExcluded.map((i) =>
        i.id === 'ielts-prep' ? { ...i, excluded: true } : i
      );
      expect(applyScenario(excludedPrep, 1.25).find((i) => i.id === 'ielts-prep')?.estimate).toBe(15000);
      // sanitizeItems preserves the flag through import.
      const roundTrip = sanitizeItems(withExcluded);
      expect(roundTrip?.find((i) => i.id === 'ielts')?.excluded).toBe(true);
    });

    it('uni-assist count math preserves defaults and clamps', () => {
      expect(uniAssistFees(0)).toEqual({ first: 0, additional: 0, total: 0 });
      expect(uniAssistFees(1)).toEqual({ first: 75, additional: 0, total: 75 });
      expect(uniAssistFees(5)).toEqual({ first: 75, additional: 120, total: 195 });
      expect(uniAssistFees(20).total).toBe(75 + 19 * 30);
      expect(uniAssistFees(99).total).toBe(75 + 19 * 30);
      const items = initializeItems(costsData as any);
      const three = applyUniAssistCount(items, 3);
      expect(three.find((i) => i.id === 'uni-assist-first')?.estimate).toBe(75);
      expect(three.find((i) => i.id === 'uni-assist-additional')?.estimate).toBe(60);
      const none = applyUniAssistCount(items, 0);
      expect(none.find((i) => i.id === 'uni-assist-first')?.estimate).toBe(0);
      expect(none.find((i) => i.id === 'uni-assist-additional')?.estimate).toBe(0);
    });

    it('savings-per-month math handles future, past and done', () => {
      const now = new Date(2026, 11, 16); // 16 Dec 2026
      const goal = computeSavingsGoal(1000000, 200000, { type: 'summer', year: 2027 }, now);
      expect(goal.remainingBDT).toBe(800000);
      expect(goal.monthsLeft).toBe(4); // mid-Dec to 1 Apr, rounded up
      expect(goal.monthlyBDT).toBe(200000);
      expect(goal.status).toBe('saving');

      const done = computeSavingsGoal(500000, 500000, { type: 'winter', year: 2027 }, now);
      expect(done).toEqual({ remainingBDT: 0, monthsLeft: 0, monthlyBDT: 0, status: 'done' });

      const past = computeSavingsGoal(500000, 100000, { type: 'winter', year: 2026 }, now);
      expect(past.status).toBe('past-intake');
      expect(past.monthlyBDT).toBe(400000);

      const noIntake = computeSavingsGoal(500000, 0, null, now);
      expect(noIntake.status).toBe('past-intake');
      expect(noIntake.remainingBDT).toBe(500000);
    });

    it('user notes sanitize, cap at 500 and round-trip through sanitizeItems', () => {
      expect(sanitizeUserNote('paid via student file')).toBe('paid via student file');
      expect(sanitizeUserNote('')).toBeUndefined();
      expect(sanitizeUserNote(42)).toBeUndefined();
      expect(sanitizeUserNote('x'.repeat(600))).toHaveLength(500);
      const items = initializeItems(costsData as any).map((i) =>
        i.id === 'pocket-money' ? { ...i, userNote: 'cash for first month' } : i
      );
      const roundTrip = sanitizeItems(items);
      expect(roundTrip?.find((i) => i.id === 'pocket-money')?.userNote).toBe('cash for first month');
      expect(roundTrip?.find((i) => i.id === 'ielts')?.userNote).toBeUndefined();
    });

    it('profile sanitizes with caps and safe defaults', () => {
      expect(sanitizeProfile(null)).toEqual(EMPTY_PROFILE);
      expect(sanitizeProfile('nope')).toEqual(EMPTY_PROFILE);
      const p = sanitizeProfile({
        name: 'Rashel',
        university: 'TU Dortmund',
        programme: 123,
        aboutPlan: 'y'.repeat(1500),
        extra: 'dropped',
      });
      expect(p.name).toBe('Rashel');
      expect(p.university).toBe('TU Dortmund');
      expect(p.programme).toBe('');
      expect(p.aboutPlan).toHaveLength(1000);
      expect(sanitizeProfile({ name: 'n'.repeat(200) }).name).toHaveLength(80);
    });

    it('seed includes tuition, residence permit and broadcasting fee', () => {
      const ids = costsData.items.map((i: any) => i.id);
      expect(ids).toContain('tuition-fee');
      expect(ids).toContain('residence-permit');
      expect(ids).toContain('broadcasting-fee');
      const tuition = costsData.items.find((i: any) => i.id === 'tuition-fee');
      expect(tuition?.default).toBe(0);
    });
  });
});
