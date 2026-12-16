'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { UserCostItem } from '@/types';
import { convertToBDT, getEffectiveRate } from '@/lib/budget';
import {
  formatCurrency,
  extractDomain,
  getFreshnessStatus,
  formatDateLocalized,
  parseAmountInput,
} from '@/lib/utils';
import { useToast } from '@/components/ui/toast';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  ExternalLink,
  Trash2,
  Info,
  ChevronDown,
  Undo2,
  StickyNote,
  Check,
} from 'lucide-react';

interface CostItemCardProps {
  item: UserCostItem;
  onOpenMobileEdit?: (item: UserCostItem) => void;
}

export function CostItemCard({ item, onOpenMobileEdit }: CostItemCardProps) {
  const t = useT();
  const { toggleArranged, toggleExcluded, setEstimate, setActualPaid, setUserNote, deleteItem, items, setItems, exchangeRate, language } = useStore();
  const { addToast } = useToast();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const effectiveRate = getEffectiveRate(
    exchangeRate.manualOverride ? (exchangeRate.manualRate || exchangeRate.rate) : exchangeRate.rate,
    exchangeRate.bankMargin
  );

  const bdtEstimate = convertToBDT(item.estimate, item.currency, effectiveRate, 0);

  // Freshness & Domain extraction
  const domain = extractDomain(item.sourceUrl);
  const freshness = getFreshnessStatus(item.lastVerified);

  const freshnessColor = {
    fresh: 'bg-emerald-500',
    moderate: 'bg-amber-500',
    stale: 'bg-zinc-400 dark:bg-zinc-600',
  }[freshness.status];

  // Meaningful status badges ONLY (no generic "fee" badge)
  const isSpecialType = item.type === 'refundable' || item.type === 'released-monthly' || item.type === 'optional';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.15 }}
      className={`border rounded-xl p-3 sm:p-3.5 transition-colors ${
        item.excluded
          ? 'bg-muted/40 border-border/50 opacity-60'
          : item.arranged
            ? 'bg-emerald-500/5 border-emerald-500/25'
            : 'bg-card border-border/70 hover:border-border'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        {/* Left: Checkbox + Title + Domain Source */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {/* Arranged Checkbox with min 44px target area */}
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center justify-center p-1 cursor-pointer">
                  <Checkbox
                    checked={item.arranged && !item.excluded}
                    disabled={item.excluded}
                    onCheckedChange={() => toggleArranged(item.id)}
                    aria-label={`${item.labelEn} - ${t('arranged')}`}
                    className="h-4.5 w-4.5 rounded-md"
                  />
                </div>
              </TooltipTrigger>
              <TooltipContent side="right" className="max-w-xs text-xs">
                <p>{t('arrangedTooltip')}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                onClick={() => toggleArranged(item.id)}
                className={`text-xs sm:text-sm font-medium leading-tight cursor-pointer transition-colors ${
                  item.excluded
                    ? 'line-through text-muted-foreground'
                    : item.arranged
                      ? 'line-through text-muted-foreground'
                      : 'text-foreground hover:text-primary'
                }`}
              >
                {language === 'bn' ? item.labelBn : item.labelEn}
              </span>

              {item.userNote?.trim() && (
                <span
                  className="inline-flex items-center gap-0.5 text-xs text-primary shrink-0"
                  title={language === 'bn' ? 'আমার নোট আছে' : 'Has my note'}
                  aria-label={language === 'bn' ? 'আমার নোট আছে' : 'Has my note'}
                >
                  <StickyNote className="h-3.5 w-3.5" />
                </span>
              )}

              {item.excluded && (
                <Badge variant="secondary" className="text-xs px-1.5 py-0 font-normal shrink-0">
                  {language === 'bn' ? 'বাদ দেওয়া হয়েছে' : 'Excluded'}
                </Badge>
              )}

              {/* Show badge ONLY for meaningful types */}
              {isSpecialType && (
                <Badge
                  variant={item.type === 'refundable' ? 'success' : item.type === 'released-monthly' ? 'info' : 'secondary'}
                  className="text-xs px-1.5 py-0 font-normal shrink-0"
                >
                  {item.type === 'refundable'
                    ? t('refundable')
                    : item.type === 'released-monthly'
                    ? t('releasedMonthly')
                    : t('optional')}
                </Badge>
              )}
            </div>

            {/* Source domain + freshness link */}
            <div className="flex items-center gap-1.5 mt-0.5 text-xs text-muted-foreground">
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${freshnessColor}`} />

              {domain ? (
                <a
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 hover:underline text-muted-foreground hover:text-foreground"
                >
                  <span>{domain}</span>
                  <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                  {item.lastVerified && (
                    <span className="opacity-70 tabular-nums ml-1">
                      · {formatDateLocalized(item.lastVerified, language)}
                    </span>
                  )}
                </a>
              ) : (
                <span className="opacity-70">
                  {t('personalEstimate')}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Amounts & Secondary Menu */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <p className="font-bold tabular-nums text-xs sm:text-sm text-foreground">
              {formatCurrency(item.estimate, item.currency, language)}
            </p>
            {item.currency === 'EUR' && (
              <p className="text-xs text-muted-foreground tabular-nums">
                ≈ {formatCurrency(bdtEstimate, 'BDT', language)}
              </p>
            )}
            {item.actualPaid !== null && (
              <p className="text-xs tabular-nums text-emerald-600 dark:text-emerald-400">
                {t('actualPaid')}: {formatCurrency(item.actualPaid, item.currency, language)}
              </p>
            )}
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => toggleExcluded(item.id)}
            className={`h-8 w-8 ${item.excluded ? 'text-muted-foreground hover:text-foreground' : 'text-muted-foreground hover:text-destructive'}`}
            aria-label={
              item.excluded
                ? language === 'bn' ? 'হিসাবে আবার যোগ করুন' : 'Include in total again'
                : language === 'bn' ? 'হিসাব থেকে বাদ দিন' : 'Exclude from total'
            }
            title={
              item.excluded
                ? language === 'bn' ? 'হিসাবে আবার যোগ করুন' : 'Include in total again'
                : language === 'bn' ? 'হিসাব থেকে বাদ দিন' : 'Exclude from total'
            }
          >
            {item.excluded ? <Undo2 className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
          </Button>

          {/* Expand/collapse chevron: clearly opens the detail section */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              if (onOpenMobileEdit && window.innerWidth < 768) {
                onOpenMobileEdit(item);
              } else {
                setExpanded(!expanded);
              }
            }}
            className="h-8 w-8 text-muted-foreground hover:text-foreground"
            aria-expanded={expanded}
            aria-label={
              expanded
                ? language === 'bn' ? 'বিস্তারিত বন্ধ করুন' : 'Collapse details'
                : language === 'bn' ? 'বিস্তারিত খুলুন' : 'Expand details'
            }
            title={
              expanded
                ? language === 'bn' ? 'বিস্তারিত বন্ধ করুন' : 'Collapse details'
                : language === 'bn' ? 'বিস্তারিত খুলুন' : 'Expand details'
            }
          >
            <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Inline Quick Drawer on Desktop */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3 pt-3 border-t border-border/50 space-y-3 overflow-hidden text-xs"
          >
            {/* Note banner */}
            {(item.noteBn || item.noteEn) && (
              <div className="flex items-start gap-2 bg-muted/50 p-2.5 rounded-lg border border-border/40 text-muted-foreground">
                <Info className="h-3.5 w-3.5 shrink-0 text-primary mt-0.5" />
                <span>{language === 'bn' ? item.noteBn : item.noteEn}</span>
              </div>
            )}

            {/* Editable inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-muted/30 p-2.5 rounded-lg border border-border/40">
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">
                  {t('estimate')} ({item.currency})
                </label>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={item.estimate}
                  onChange={(e) => setEstimate(item.id, parseAmountInput(e.target.value) ?? 0)}
                  className="h-8 text-base sm:text-sm tabular-nums bg-background"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">
                  {t('actualPaid')} ({item.currency})
                </label>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={item.actualPaid ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setActualPaid(item.id, val.trim() === '' ? null : parseAmountInput(val) ?? 0);
                  }}
                  className="h-8 text-base sm:text-sm tabular-nums bg-background"
                  placeholder="—"
                />
              </div>
            </div>

            {/* Personal note: the visitor's own expense description */}
            <div className="bg-muted/30 p-2.5 rounded-lg border border-border/40">
              <div className="flex items-center justify-between mb-1">
                <label htmlFor={`user-note-${item.id}`} className="text-xs font-semibold text-foreground">
                  {language === 'bn' ? 'আমার নোট' : 'My note'}
                </label>
                {item.userNote?.trim() && (
                  <span className="inline-flex items-center gap-0.5 text-xs text-emerald-600 dark:text-emerald-400">
                    <Check className="h-3 w-3" />
                    {language === 'bn' ? 'সেভ হয়েছে' : 'Saved'}
                  </span>
                )}
              </div>
              <textarea
                id={`user-note-${item.id}`}
                value={item.userNote ?? ''}
                maxLength={500}
                rows={2}
                onChange={(e) => setUserNote(item.id, e.target.value)}
                placeholder={
                  language === 'bn'
                    ? 'নিজের মতো করে লিখুন — যেমন: ৫ জানুয়ারি স্টুডেন্ট ফাইল দিয়ে পেমেন্ট করেছি, রসিদ Drive-এ আছে'
                    : 'Write it your way — e.g. paid via student file on 5 Jan, receipt in Drive'
                }
                className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-base sm:text-sm leading-relaxed placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
              />
            </div>

            {/* Include / exclude toggle */}
            <div className="flex items-center justify-between gap-3 bg-muted/30 p-2.5 rounded-lg border border-border/40">
              <div>
                <p className="text-xs font-semibold text-foreground">
                  {language === 'bn' ? 'মোট হিসাবে রাখুন' : 'Include in total'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {language === 'bn'
                    ? 'বন্ধ করলে এই খরচ কোনো মোট, চার্ট বা প্রিন্টে ধরা হবে না।'
                    : 'When off, this item counts in no totals, charts or print.'}
                </p>
              </div>
              <Switch
                checked={!item.excluded}
                onCheckedChange={() => toggleExcluded(item.id)}
                aria-label={language === 'bn' ? 'মোট হিসাবে রাখুন' : 'Include in total'}
              />
            </div>

            {/* Custom item delete */}
            {item.isCustom && (
              <div className="flex justify-end pt-1">
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    if (!confirmingDelete) {
                      setConfirmingDelete(true);
                      return;
                    }
                    const previousItems = items;
                    deleteItem(item.id);
                    addToast({
                      title: language === 'bn' ? 'আইটেম মুছে ফেলা হয়েছে' : 'Item deleted',
                      variant: 'success',
                      action: { label: t('undo'), onClick: () => setItems(previousItems) },
                    });
                  }}
                  className="h-7 text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" />
                  {confirmingDelete
                    ? language === 'bn' ? 'নিশ্চিত মুছবেন?' : 'Confirm delete?'
                    : t('deleteItem')}
                </Button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
