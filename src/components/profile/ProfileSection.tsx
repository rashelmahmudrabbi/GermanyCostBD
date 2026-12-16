'use client';

import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store';
import costsData from '@/data/costs.json';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { User, Pencil, GraduationCap, MapPin, CalendarDays, Building2 } from 'lucide-react';

const cityAdjustments = costsData.cityAdjustments as Record<string, { labelBn: string; labelEn: string }>;

export function ProfileDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { profile, setProfile, intake, setIntake, activeCity, setActiveCity, language } = useStore();
  const bn = language === 'bn';
  const [name, setName] = useState('');
  const [university, setUniversity] = useState('');
  const [programme, setProgramme] = useState('');
  const [aboutPlan, setAboutPlan] = useState('');
  const [intakeType, setIntakeType] = useState<'winter' | 'summer'>('winter');
  const [intakeYear, setIntakeYear] = useState('');
  const [city, setCity] = useState('berlin');

  useEffect(() => {
    if (!open) return;
    setName(profile.name);
    setUniversity(profile.university);
    setProgramme(profile.programme);
    setAboutPlan(profile.aboutPlan);
    setIntakeType(intake?.type ?? 'winter');
    setIntakeYear(intake ? String(intake.year) : '');
    setCity(activeCity);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSave = () => {
    setProfile({ name: name.trim(), university: university.trim(), programme: programme.trim(), aboutPlan: aboutPlan.trim() });
    const year = parseInt(intakeYear, 10);
    if (Number.isInteger(year) && year >= 2025 && year <= 2035) {
      setIntake({ type: intakeType, year });
    }
    setActiveCity(city);
    onOpenChange(false);
  };

  const handleClear = () => {
    setProfile({ name: '', university: '', programme: '', aboutPlan: '' });
    onOpenChange(false);
  };

  const textareaClass =
    'w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm leading-relaxed placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{bn ? 'আমার প্রোফাইল' : 'My profile'}</DialogTitle>
          <DialogDescription>
            {bn
              ? 'নিজের তথ্য লিখে সেভ করুন। কোনো অ্যাকাউন্ট নেই — প্রোফাইল শুধু এই ব্রাউজারেই সেভ থাকে।'
              : 'Write your own details and save. No account — your profile is saved only in this browser.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="profile-name">{bn ? 'আপনার নাম' : 'Your name'}</Label>
            <Input id="profile-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)}
              placeholder={bn ? 'যেমন: রাশেল মাহমুদ রাব্বি' : 'e.g. Rashel Mahmud Rabbi'} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-university">{bn ? 'লক্ষ্য বিশ্ববিদ্যালয়' : 'Target university'}</Label>
            <Input id="profile-university" value={university} maxLength={120} onChange={(e) => setUniversity(e.target.value)}
              placeholder={bn ? 'যেমন: TU Dortmund' : 'e.g. TU Dortmund'} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-programme">{bn ? 'লক্ষ্য প্রোগ্রাম / কোর্স' : 'Target programme / course'}</Label>
            <Input id="profile-programme" value={programme} maxLength={120} onChange={(e) => setProgramme(e.target.value)}
              placeholder={bn ? 'যেমন: MSc Data Science' : 'e.g. MSc Data Science'} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{bn ? 'লক্ষ্য ইনটেক' : 'Target intake'}</Label>
              <div className="flex gap-2">
                <Select value={intakeType} onValueChange={(v) => setIntakeType(v as 'winter' | 'summer')}>
                  <SelectTrigger aria-label={bn ? 'ইনটেকের ধরন' : 'Intake type'}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="winter">{bn ? 'উইন্টার' : 'Winter'}</SelectItem>
                    <SelectItem value="summer">{bn ? 'সামার' : 'Summer'}</SelectItem>
                  </SelectContent>
                </Select>
                <Input value={intakeYear} inputMode="numeric" maxLength={4} className="w-20"
                  onChange={(e) => setIntakeYear(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="2027" aria-label={bn ? 'ইনটেকের বছর' : 'Intake year'} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{bn ? 'জার্মানিতে শহর' : 'City in Germany'}</Label>
              <Select value={city} onValueChange={setCity}>
                <SelectTrigger aria-label={bn ? 'শহর' : 'City'}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(cityAdjustments).map(([id, c]) => (
                    <SelectItem key={id} value={id}>{bn ? c.labelBn : c.labelEn}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-about">{bn ? 'আমার পরিকল্পনা সম্পর্কে' : 'About my plan'}</Label>
            <textarea id="profile-about" value={aboutPlan} maxLength={1000} rows={4}
              onChange={(e) => setAboutPlan(e.target.value)} className={textareaClass}
              placeholder={bn
                ? 'নিজের পরিকল্পনা লিখুন — যেমন: MOI দিয়ে আবেদন করব, IELTS প্রস্তুতি চলছে, ব্লকড একাউন্টের টাকা জোগাড় হচ্ছে…'
                : 'Write your plan — e.g. applying with MOI, IELTS prep ongoing, saving for the blocked account…'} />
          </div>
        </div>

        <DialogFooter className="flex flex-row justify-between sm:justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={handleClear} className="text-destructive hover:text-destructive">
            {bn ? 'প্রোফাইল মুছুন' : 'Clear profile'}
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              {bn ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button size="sm" onClick={handleSave}>{bn ? 'সেভ করুন' : 'Save'}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ProfileCard() {
  const { profile, intake, activeCity, language } = useStore();
  const bn = language === 'bn';
  const [open, setOpen] = useState(false);
  const hasProfile = !!(profile.name || profile.university || profile.programme || profile.aboutPlan);
  const cityLabel = cityAdjustments[activeCity] ? (bn ? cityAdjustments[activeCity].labelBn : cityAdjustments[activeCity].labelEn) : activeCity;
  const intakeLabel = intake
    ? bn
      ? `${intake.type === 'winter' ? 'উইন্টার' : 'সামার'} ${intake.year}`
      : `${intake.type === 'winter' ? 'Winter' : 'Summer'} ${intake.year}`
    : null;

  return (
    <>
      <Card className="border-border/80 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <User className="h-4 w-4 text-primary" />
                {bn ? 'আমার প্রোফাইল' : 'My profile'}
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                {bn ? 'শুধু এই ব্রাউজারে সেভ থাকে — কোনো অ্যাকাউন্ট নেই।' : 'Saved only in this browser — no account.'}
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => setOpen(true)} className="h-8 shrink-0">
              <Pencil className="h-3.5 w-3.5 mr-1" />
              {hasProfile ? (bn ? 'সম্পাদনা' : 'Edit') : (bn ? 'তৈরি করুন' : 'Create')}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="text-sm space-y-2">
          {hasProfile ? (
            <>
              {profile.name && <p className="font-semibold text-base">{profile.name}</p>}
              {profile.university && (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Building2 className="h-4 w-4 shrink-0" /> {profile.university}
                </p>
              )}
              {profile.programme && (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <GraduationCap className="h-4 w-4 shrink-0" /> {profile.programme}
                </p>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                {intakeLabel && (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-4 w-4" /> {intakeLabel}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" /> {cityLabel}
                </span>
              </div>
              {profile.aboutPlan && (
                <p className="text-muted-foreground whitespace-pre-wrap border-t border-border/50 pt-2">{profile.aboutPlan}</p>
              )}
            </>
          ) : (
            <p className="text-muted-foreground text-xs sm:text-sm">
              {bn
                ? 'নিজের নাম, লক্ষ্য বিশ্ববিদ্যালয়, প্রোগ্রাম আর পরিকল্পনা লিখে সেভ করুন — এই প্ল্যানারটা আপনার নিজের হয়ে উঠুক।'
                : 'Save your name, target university, programme and plan — make this planner your own.'}
            </p>
          )}
        </CardContent>
      </Card>
      <ProfileDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

export function ProfileBanner() {
  const { profile, intake, activeCity, language, items } = useStore();
  const bn = language === 'bn';
  const [open, setOpen] = useState(false);
  const hasProfile = !!(profile.name || profile.university || profile.programme || profile.aboutPlan);
  const cityLabel = cityAdjustments[activeCity] ? (bn ? cityAdjustments[activeCity].labelBn : cityAdjustments[activeCity].labelEn) : activeCity;
  const intakeLabel = intake
    ? bn
      ? `${intake.type === 'winter' ? 'উইন্টার' : 'সামার'} ${intake.year}`
      : `${intake.type === 'winter' ? 'Winter' : 'Summer'} ${intake.year}`
    : null;
  const included = items.filter((i) => !i.excluded);
  const arranged = included.filter((i) => i.arranged).length;
  const pct = included.length > 0 ? Math.round((arranged / included.length) * 100) : 0;
  const initials = (profile.name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || '?';

  return (
    <>
      <section
        aria-label={bn ? 'আমার প্রোফাইল' : 'My profile'}
        className="rounded-2xl border border-border/70 bg-gradient-to-r from-primary/10 via-card to-card p-4 sm:p-5 shadow-sm transition-shadow hover:shadow-md"
      >
        <div className="flex flex-wrap items-center gap-4">
          <div
            aria-hidden="true"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary text-lg font-extrabold text-primary-foreground shadow-sm"
          >
            {hasProfile ? initials : <User className="h-6 w-6" />}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="text-base sm:text-lg font-bold truncate">
                {profile.name || (bn ? 'আমার প্রোফাইল' : 'My profile')}
              </h2>
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary tabular-nums">
                {bn ? `প্রস্তুতি ${pct}%` : `${pct}% prepared`} · {arranged}/{included.length}
              </span>
            </div>
            {hasProfile ? (
              <>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs sm:text-sm text-muted-foreground">
                  {profile.programme && (
                    <span className="inline-flex items-center gap-1.5">
                      <GraduationCap className="h-4 w-4 shrink-0" /> {profile.programme}
                    </span>
                  )}
                  {profile.university && (
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="h-4 w-4 shrink-0" /> {profile.university}
                    </span>
                  )}
                  {intakeLabel && (
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="h-4 w-4 shrink-0" /> {intakeLabel}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 shrink-0" /> {cityLabel}
                  </span>
                </div>
                {profile.aboutPlan && (
                  <p className="text-xs sm:text-sm text-muted-foreground whitespace-pre-wrap">{profile.aboutPlan}</p>
                )}
              </>
            ) : (
              <p className="text-xs sm:text-sm text-muted-foreground">
                {bn
                  ? 'নিজের নাম, লক্ষ্য বিশ্ববিদ্যালয়, প্রোগ্রাম আর পরিকল্পনা সেভ করুন — শুধু এই ব্রাউজারেই থাকে, কোনো অ্যাকাউন্ট নেই।'
                  : 'Save your name, target university, programme and plan — kept only in this browser, no account.'}
              </p>
            )}
            <div className="h-1.5 w-full max-w-md overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-primary transition-all duration-700" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => setOpen(true)} className="h-9 shrink-0">
            <Pencil className="h-3.5 w-3.5 mr-1" />
            {hasProfile ? (bn ? 'সম্পাদনা' : 'Edit') : (bn ? 'প্রোফাইল তৈরি করুন' : 'Create profile')}
          </Button>
        </div>
      </section>
      <ProfileDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
