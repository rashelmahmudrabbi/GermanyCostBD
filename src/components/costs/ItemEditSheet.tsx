'use client';

import { useState, useEffect } from 'react';
import { useStore } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { UserCostItem } from '@/types';
import { convertToBDT, getEffectiveRate } from '@/lib/budget';
import { formatCurrency, parseAmountInput } from '@/lib/utils';
import { useToast } from '@/components/ui/toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Trash2 } from 'lucide-react';

interface ItemEditSheetProps {
  item: UserCostItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ItemEditSheet({ item, open, onOpenChange }: ItemEditSheetProps) {
  const t = useT();
  const { setEstimate, setActualPaid, setUserNote, toggleArranged, toggleExcluded, deleteItem, items, setItems, exchangeRate, language } = useStore();
  const { addToast } = useToast();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const [estimate, setLocalEstimate] = useState<string>('0');
  const [actualPaid, setLocalActualPaid] = useState<string>('');
  const [arranged, setLocalArranged] = useState<boolean>(false);
  const [excluded, setLocalExcluded] = useState<boolean>(false);
  const [userNote, setLocalUserNote] = useState<string>('');

  useEffect(() => {
    if (item) {
      setLocalEstimate(String(item.estimate));
      setConfirmingDelete(false);
      setLocalActualPaid(item.actualPaid !== null ? String(item.actualPaid) : '');
      setLocalArranged(item.arranged);
      setLocalExcluded(item.excluded === true);
      setLocalUserNote(item.userNote ?? '');
    }
  }, [item]);

  if (!item) return null;

  const effectiveRate = getEffectiveRate(
    exchangeRate.manualOverride ? (exchangeRate.manualRate || exchangeRate.rate) : exchangeRate.rate,
    exchangeRate.bankMargin
  );

  const bdtEstimate = convertToBDT(parseAmountInput(estimate) ?? 0, item.currency, effectiveRate, 0);

  const handleSave = () => {
    setEstimate(item.id, parseAmountInput(estimate) ?? 0);
    setActualPaid(item.id, actualPaid.trim() === '' ? null : parseAmountInput(actualPaid) ?? 0);
    if (arranged !== item.arranged) {
      toggleArranged(item.id);
    }
    if (excluded !== (item.excluded === true)) {
      toggleExcluded(item.id);
    }
    setUserNote(item.id, userNote);
    onOpenChange(false);
  };

  const handleDelete = () => {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    const previousItems = items;
    deleteItem(item.id);
    onOpenChange(false);
    addToast({
      title: language === 'bn' ? 'আইটেম মুছে ফেলা হয়েছে' : 'Item deleted',
      variant: 'success',
      action: { label: t('undo'), onClick: () => setItems(previousItems) },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="fixed bottom-0 top-auto sm:top-[50%] sm:bottom-auto w-full max-w-lg translate-y-0 sm:translate-y-[-50%] rounded-t-2xl sm:rounded-xl p-6 shadow-2xl">
        <DialogHeader className="text-left pb-2 border-b">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-base font-semibold leading-normal">
              {language === 'bn' ? item.labelBn : item.labelEn}
            </DialogTitle>
            <Badge variant="outline" className="tabular-nums text-xs">
              {item.currency}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Arranged toggle */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border">
            <div>
              <Label className="text-sm font-medium">{t('arranged')}</Label>
              <p className="text-xs text-muted-foreground">{t('arrangedTooltip')}</p>
            </div>
            <Switch
              checked={arranged}
              onCheckedChange={setLocalArranged}
            />
          </div>

          {/* Include / exclude toggle */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border">
            <div>
              <Label className="text-sm font-medium">
                {language === 'bn' ? 'মোট হিসাবে রাখুন' : 'Include in total'}
              </Label>
              <p className="text-xs text-muted-foreground">
                {language === 'bn'
                  ? 'বন্ধ করলে এই খরচ কোনো মোট বা চার্টে ধরা হবে না।'
                  : 'When off, this item counts in no totals or charts.'}
              </p>
            </div>
            <Switch
              checked={!excluded}
              onCheckedChange={(checked) => setLocalExcluded(!checked)}
              aria-label={language === 'bn' ? 'মোট হিসাবে রাখুন' : 'Include in total'}
            />
          </div>

          {/* Estimate */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <Label className="text-xs font-medium">{t('estimate')} ({item.currency})</Label>
              <span className="text-xs text-muted-foreground tabular-nums">
                {language === 'bn' ? 'পরিসীমা' : 'Range'}: {formatCurrency(item.min, item.currency, language)} – {formatCurrency(item.max, item.currency, language)}
              </span>
            </div>
            <Input
              type="text"
              inputMode="decimal"
              value={estimate}
              onChange={(e) => setLocalEstimate(e.target.value)}
              className="tabular-nums text-base"
            />
            {item.currency === 'EUR' && (
              <p className="text-xs text-muted-foreground tabular-nums">
                ≈ {formatCurrency(bdtEstimate, 'BDT', language)}
              </p>
            )}
          </div>

          {/* Actual paid */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">{t('actualPaid')} ({item.currency})</Label>
            <Input
              type="text"
              inputMode="decimal"
              value={actualPaid}
              onChange={(e) => setLocalActualPaid(e.target.value)}
              placeholder={language === 'bn' ? 'ঐচ্ছিক: কত টাকা পরিশোধ করেছেন' : 'Optional: actual paid'}
              className="tabular-nums text-base"
            />
          </div>

          {/* Personal note */}
          <div className="space-y-1.5">
            <Label htmlFor="sheet-user-note" className="text-xs font-medium">
              {language === 'bn' ? 'আমার নোট' : 'My note'}
            </Label>
            <textarea
              id="sheet-user-note"
              value={userNote}
              maxLength={500}
              rows={3}
              onChange={(e) => setLocalUserNote(e.target.value)}
              placeholder={
                language === 'bn'
                  ? 'নিজের মতো করে লিখুন — যেমন: ৫ জানুয়ারি স্টুডেন্ট ফাইল দিয়ে পেমেন্ট করেছি, রসিদ Drive-এ আছে'
                  : 'Write it your way — e.g. paid via student file on 5 Jan, receipt in Drive'
              }
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm leading-relaxed placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
            />
          </div>

          {/* Note if any */}
          {(item.noteBn || item.noteEn) && (
            <p className="text-xs text-muted-foreground bg-muted/50 p-2.5 rounded-lg border">
              ℹ️ {language === 'bn' ? item.noteBn : item.noteEn}
            </p>
          )}
        </div>

        <DialogFooter className="flex flex-row justify-between items-center sm:justify-between pt-2 border-t gap-2">
          {item.isCustom ? (
            <Button variant="destructive" size="sm" onClick={handleDelete} className="text-xs">
              <Trash2 className="h-4 w-4 mr-1" />
              {confirmingDelete
                ? language === 'bn' ? 'নিশ্চিত মুছবেন?' : 'Confirm delete?'
                : t('deleteItem')}
            </Button>
          ) : <div />}

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              {t('cancel')}
            </Button>
            <Button size="sm" onClick={handleSave}>
              {t('save')}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
