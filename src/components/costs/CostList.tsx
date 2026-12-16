'use client';

import { useState, useMemo } from 'react';
import { useStore } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { UserCostItem } from '@/types';
import { CostItemCard } from './CostItemCard';
import { AddItemDialog } from './AddItemDialog';
import { ItemEditSheet } from './ItemEditSheet';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Plus,
  Filter,
  X,
  Search,
  CheckCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus as PlusIcon,
  FileText,
  GraduationCap,
  Building2,
  Stamp,
  Home,
  Plane,
  LucideIcon,
} from 'lucide-react';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { convertToBDT, getEffectiveRate, uniAssistFees } from '@/lib/budget';
import costsData from '@/data/costs.json';

type FilterType = 'all' | 'pending' | 'arranged' | 'EUR' | 'BDT';

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  preparation: FileText,
  university: GraduationCap,
  'blocked-account': Building2,
  visa: Stamp,
  'housing-ticket': Home,
  arrival: Plane,
};

export function CostList() {
  const t = useT();
  const { items, activeStep, setActiveStep, language, exchangeRate, uniAssistCount, setUniAssistCount } = useStore();
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [selectedCategoryForAdd, setSelectedCategoryForAdd] = useState<string>('preparation');
  const [mobileEditingItem, setMobileEditingItem] = useState<UserCostItem | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterType>('all');
  const [sortMode, setSortMode] = useState<'default' | 'amount-desc' | 'amount-asc' | 'name'>('default');

  // Accordion open/close state: every category starts open, and the
  // first click on a header closes it (explicit boolean per category).
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(costsData.categories.map((c) => [c.id, true]))
  );

  const categories = costsData.categories;

  const effectiveRate = getEffectiveRate(
    exchangeRate.manualOverride ? (exchangeRate.manualRate || exchangeRate.rate) : exchangeRate.rate,
    exchangeRate.bankMargin
  );

  const toggleCategory = (catId: string) => {
    setOpenCategories((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }));
  };

  const handleOpenAddForCategory = (catId: string) => {
    setSelectedCategoryForAdd(catId);
    setAddDialogOpen(true);
  };

  // Filter categories by active step if selected
  const visibleCategories = activeStep !== null
    ? categories.filter((_, idx) => idx === activeStep)
    : categories;

  // Search and filter logic
  const filteredItemsByCategory = useMemo(() => {
    const map: Record<string, UserCostItem[]> = {};
    const query = searchQuery.trim().toLowerCase();

    for (const cat of categories) {
      const catItems = items
        .filter((i) => i.category === cat.id)
        .sort((a, b) => a.order - b.order)
        .filter((item) => {
          if (statusFilter === 'pending' && (item.arranged || item.excluded)) return false;
          if (statusFilter === 'arranged' && (!item.arranged || item.excluded)) return false;
          if (statusFilter === 'EUR' && item.currency !== 'EUR') return false;
          if (statusFilter === 'BDT' && item.currency !== 'BDT') return false;

          if (query) {
            const matchBn = item.labelBn?.toLowerCase().includes(query);
            const matchEn = item.labelEn?.toLowerCase().includes(query);
            const matchNoteBn = item.noteBn?.toLowerCase().includes(query);
            const matchNoteEn = item.noteEn?.toLowerCase().includes(query);
            return matchBn || matchEn || matchNoteBn || matchNoteEn;
          }

          return true;
        });

      if (sortMode === 'amount-desc' || sortMode === 'amount-asc') {
        const bdt = (i: UserCostItem) => convertToBDT(i.actualPaid ?? i.estimate, i.currency, effectiveRate);
        catItems.sort((a, b) => (sortMode === 'amount-desc' ? bdt(b) - bdt(a) : bdt(a) - bdt(b)));
      } else if (sortMode === 'name') {
        catItems.sort((a, b) => (language === 'bn' ? a.labelBn : a.labelEn).localeCompare(language === 'bn' ? b.labelBn : b.labelEn));
      }
      map[cat.id] = catItems;
    }

    return map;
  }, [items, categories, searchQuery, statusFilter, sortMode, effectiveRate, language]);

  return (
    <section className="space-y-4" id="cost-list">
      {/* Search Bar & Quick Filters */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#121217] border border-border/70 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder={t('searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-8 h-9 text-base sm:text-sm bg-muted/40 focus-visible:ring-1 border-border/70"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Add Item Button */}
          <Button
            size="sm"
            onClick={() => {
              setSelectedCategoryForAdd(activeStep !== null ? categories[activeStep].id : 'preparation');
              setAddDialogOpen(true);
            }}
            className="h-9 text-xs gap-1.5 shadow-2xs shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{t('addItem')}</span>
          </Button>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
          <span className="text-muted-foreground text-xs font-semibold uppercase pr-1 shrink-0 flex items-center gap-1">
            <Filter className="h-3 w-3" />
            {language === 'bn' ? 'ফিল্টার:' : 'Filter:'}
          </span>

          <button
            onClick={() => setStatusFilter('all')}
            className={`px-2.5 py-1 rounded-lg font-medium transition-all shrink-0 cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-primary text-primary-foreground shadow-2xs font-semibold'
                : 'bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            {t('filterAll')}
          </button>

          <button
            onClick={() => setStatusFilter('pending')}
            className={`px-2.5 py-1 rounded-lg font-medium transition-all shrink-0 flex items-center gap-1 cursor-pointer ${
              statusFilter === 'pending'
                ? 'bg-amber-600 text-white shadow-2xs font-semibold'
                : 'bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            <Clock className="h-3 w-3" />
            <span>{t('filterPending')}</span>
          </button>

          <button
            onClick={() => setStatusFilter('arranged')}
            className={`px-2.5 py-1 rounded-lg font-medium transition-all shrink-0 flex items-center gap-1 cursor-pointer ${
              statusFilter === 'arranged'
                ? 'bg-emerald-600 text-white shadow-2xs font-semibold'
                : 'bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            <CheckCircle className="h-3 w-3" />
            <span>{t('filterArranged')}</span>
          </button>

          <button
            onClick={() => setStatusFilter('EUR')}
            className={`px-2.5 py-1 rounded-lg font-medium transition-all shrink-0 tabular-nums cursor-pointer ${
              statusFilter === 'EUR'
                ? 'bg-blue-600 text-white shadow-2xs font-semibold'
                : 'bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            {t('filterEUR')}
          </button>

          <button
            onClick={() => setStatusFilter('BDT')}
            className={`px-2.5 py-1 rounded-lg font-medium transition-all shrink-0 tabular-nums cursor-pointer ${
              statusFilter === 'BDT'
                ? 'bg-blue-600 text-white shadow-2xs font-semibold'
                : 'bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            {t('filterBDT')}
          </button>

          <span className="ml-auto flex items-center gap-1.5 shrink-0">
            <label className="text-muted-foreground font-medium" htmlFor="cost-sort">
              {language === 'bn' ? 'সাজান:' : 'Sort:'}
            </label>
            <select
              id="cost-sort"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as typeof sortMode)}
              className="h-7 rounded-lg border border-border/70 bg-muted/50 px-1.5 text-xs font-medium cursor-pointer"
            >
              <option value="default">{language === 'bn' ? 'ডিফল্ট' : 'Default'}</option>
              <option value="amount-desc">{language === 'bn' ? 'বেশি খরচ আগে' : 'Highest first'}</option>
              <option value="amount-asc">{language === 'bn' ? 'কম খরচ আগে' : 'Lowest first'}</option>
              <option value="name">{language === 'bn' ? 'নাম অনুযায়ী' : 'By name'}</option>
            </select>
            <button
              onClick={() => setOpenCategories(Object.fromEntries(categories.map((c) => [c.id, true])))}
              className="px-2 py-1 rounded-lg bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground font-medium cursor-pointer"
            >
              {language === 'bn' ? 'সব খুলুন' : 'Expand all'}
            </button>
            <button
              onClick={() => setOpenCategories(Object.fromEntries(categories.map((c) => [c.id, false])))}
              className="px-2 py-1 rounded-lg bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground font-medium cursor-pointer"
            >
              {language === 'bn' ? 'সব বন্ধ' : 'Collapse all'}
            </button>
          </span>

          {activeStep !== null && (
            <button
              onClick={() => setActiveStep(null)}
              className="px-2 py-1 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 text-xs font-medium flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <span>{language === 'bn' ? 'ধাপ ফিল্টার বাতিল' : 'Clear step filter'}</span>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Category Accordion Cards */}
      <div className="space-y-4">
        {visibleCategories.map((category) => {
          const categoryItems = filteredItemsByCategory[category.id] || [];
          const allItemsInCat = items.filter((i) => i.category === category.id);
          const includedInCat = allItemsInCat.filter((i) => !i.excluded);
          const arrangedInCat = includedInCat.filter((i) => i.arranged).length;
          const isCategoryComplete = includedInCat.length > 0 && arrangedInCat === includedInCat.length;

          // Header total is always the full category total; a filtered
          // subtotal is shown separately so search/filter never makes
          // the category look cheaper than it is.
          const categoryTotalBDT = includedInCat.reduce((acc, item) => {
            return acc + convertToBDT(item.estimate, item.currency, effectiveRate, 0);
          }, 0);
          const filteredTotalBDT = categoryItems.filter((i) => !i.excluded).reduce((acc, item) => {
            return acc + convertToBDT(item.estimate, item.currency, effectiveRate, 0);
          }, 0);
          const isFiltered = searchQuery.length > 0 || statusFilter !== 'all';

          const stepIndex = categories.findIndex((c) => c.id === category.id);
          const isOpen = searchQuery.length > 0 || openCategories[category.id] === true;
          const Icon = CATEGORY_ICONS[category.id] || FileText;

          return (
            <Card
              key={category.id}
              id={`step-${stepIndex}`}
              className="scroll-mt-24 overflow-hidden border-border/70 shadow-xs transition-all"
            >
              {/* Category Collapsible Header (keyboard-accessible) */}
              <div className="bg-muted/30 hover:bg-muted/50 py-3 px-4 md:px-5 border-b border-border/40 flex items-center justify-between gap-3 select-none transition-colors">
                <button
                  type="button"
                  onClick={() => toggleCategory(category.id)}
                  aria-expanded={isOpen}
                  aria-controls={`category-panel-${category.id}`}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                >
                  <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm md:text-base font-bold leading-tight truncate">
                      {language === 'bn' ? category.labelBn : category.labelEn}
                    </span>
                    <span className="block text-xs text-muted-foreground mt-0.5 tabular-nums">
                      {language === 'bn' ? 'মোট: ' : 'Total: '}
                      <span className="font-semibold text-foreground">
                        {formatCurrency(categoryTotalBDT, 'BDT', language)}
                      </span>
                      {isFiltered && categoryItems.length !== allItemsInCat.length && (
                        <span>
                          {' · '}
                          {language === 'bn' ? 'ফিল্টারে: ' : 'Filtered: '}
                          {formatCurrency(filteredTotalBDT, 'BDT', language)}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="text-muted-foreground shrink-0 ml-auto">
                    {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </span>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <Badge
                    variant={isCategoryComplete ? 'success' : 'secondary'}
                    className="text-xs px-2 py-0.5 tabular-nums font-medium"
                  >
                    {language === 'bn'
                      ? `${formatNumber(arrangedInCat, language)} / ${formatNumber(includedInCat.length, language)}`
                      : `${arrangedInCat} / ${includedInCat.length}`}
                  </Badge>

                  <button
                    type="button"
                    onClick={() => handleOpenAddForCategory(category.id)}
                    className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-background/80 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                    title={t('addItem')}
                    aria-label={t('addItem')}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Items List */}
              {isOpen && (
                <CardContent id={`category-panel-${category.id}`} className="p-3 sm:p-4 space-y-2.5">
                  {category.id === 'university' && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-primary/5 border border-primary/20">
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold">
                          {language === 'bn' ? 'Uni-assist দিয়ে কয়টি বিশ্ববিদ্যালয়ে আবেদন করবেন?' : 'How many universities via uni-assist?'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {language === 'bn'
                            ? `প্রথমটি €৭৫, এরপর প্রতিটি €৩০ — মোট ${formatCurrency(uniAssistFees(uniAssistCount).total, 'EUR', language)}`
                            : `€75 for the first, €30 each additional — total ${formatCurrency(uniAssistFees(uniAssistCount).total, 'EUR', language)}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setUniAssistCount(uniAssistCount - 1)}
                          disabled={uniAssistCount <= 0}
                          aria-label={language === 'bn' ? 'বিশ্ববিদ্যালয়ের সংখ্যা কমান' : 'Decrease university count'}
                          className="h-8 w-8 rounded-lg border border-border bg-background flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-10 text-center tabular-nums font-bold text-base" aria-live="polite">
                          {formatNumber(uniAssistCount, language)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setUniAssistCount(uniAssistCount + 1)}
                          disabled={uniAssistCount >= 20}
                          aria-label={language === 'bn' ? 'বিশ্ববিদ্যালয়ের সংখ্যা বাড়ান' : 'Increase university count'}
                          className="h-8 w-8 rounded-lg border border-border bg-background flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-muted"
                        >
                          <PlusIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                  {categoryItems.length === 0 ? (
                    <div className="text-center py-6 text-xs text-muted-foreground">
                      {searchQuery || statusFilter !== 'all'
                        ? (language === 'bn' ? 'এই ফিল্টারে কোনো খরচ পাওয়া যায়নি' : 'No items match current filters')
                        : (language === 'bn' ? 'এই ক্যাটাগরিতে কোনো আইটেম নেই' : 'No items in this category')}
                    </div>
                  ) : (
                    categoryItems.map((item) => (
                      <CostItemCard
                        key={item.id}
                        item={item}
                        onOpenMobileEdit={(selectedItem) => setMobileEditingItem(selectedItem)}
                      />
                    ))
                  )}
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>

      {/* Dialog for adding custom item */}
      <AddItemDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        defaultCategory={selectedCategoryForAdd}
      />

      {/* Bottom Sheet for Mobile Edit */}
      <ItemEditSheet
        item={mobileEditingItem}
        open={Boolean(mobileEditingItem)}
        onOpenChange={(open) => !open && setMobileEditingItem(null)}
      />
    </section>
  );
}
