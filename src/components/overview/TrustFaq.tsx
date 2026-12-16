'use client';

import { useStore } from '@/lib/store';
import { ChevronDown, MessageSquareWarning } from 'lucide-react';

interface FaqEntry {
  qBn: string;
  qEn: string;
  aBn: string;
  aEn: string;
}

const FAQ: FaqEntry[] = [
  {
    qBn: 'ব্লকড একাউন্টে কত টাকা লাগবে, আর তা কীভাবে ফেরত পাব?',
    qEn: 'How much is the blocked account, and how do I get it back?',
    aBn: 'ভিসার জন্য €১১,৯০৪ (€৯৯২ × ১২ মাস) ব্লকড একাউন্টে জমা দিতে হয়। এটি কোনো ফি নয় — জার্মানিতে পৌঁছে নিজের ব্যাংক একাউন্টে প্রতি মাসে €৯৯২ করে রিলিজ হয়, যা দিয়ে ভাড়া ও জীবনযাপনের খরচ চলে। তাই এই হিসাবক যন্ত্রে এটি "নিজের তহবিল" হিসেবে আলাদা দেখানো হয়।',
    aEn: 'You deposit €11,904 (€992 × 12 months) for the visa. It is not a fee — after arriving in Germany, €992 is released to your own bank account every month for rent and living costs. That is why this planner shows it separately as funds you still own.',
  },
  {
    qBn: 'Uni-assist ফি কীভাবে হিসাব হয়?',
    qEn: 'How are uni-assist fees calculated?',
    aBn: 'একই সেমিস্টারে প্রথম বিশ্ববিদ্যালয়ের জন্য €৭৫ এবং প্রতিটি অতিরিক্ত বিশ্ববিদ্যালয়ের জন্য €৩০। যেমন ৫টি বিশ্ববিদ্যালয়ে আবেদন করলে €৭৫ + ৪×€৩০ = €১৯৫। অনেক বিশ্ববিদ্যালয় সরাসরি (uni-assist ছাড়া) আবেদন নেয়, সেখানে এই ফি লাগে না। চেকলিস্টে বিশ্ববিদ্যালয়ের সংখ্যা বদলালে হিসাব নিজে নিজে আপডেট হবে।',
    aEn: '€75 for the first university and €30 for each additional one in the same semester — for example 5 universities cost €75 + 4×€30 = €195. Many universities accept direct applications without uni-assist, where this fee does not apply. Change the university count in the checklist and the estimate updates automatically.',
  },
  {
    qBn: 'IELTS কি বাধ্যতামূলক? MOI (Medium of Instruction) দিয়ে হবে?',
    qEn: 'Is IELTS mandatory? Does an MOI certificate work?',
    aBn: 'ভিসার জন্য আলাদা করে IELTS বাধ্যতামূলক নয়; মূল শর্ত বিশ্ববিদ্যালয়ের। অনেক ইংরেজি-মাধ্যম প্রোগ্রাম MOI সার্টিফিকেট গ্রহণ করে, আবার অনেকে IELTS ৬.০–৬.৫ চায়। আবেদনের আগে প্রতিটি প্রোগ্রামের অফিসিয়াল পেজে ভাষার শর্ত যাচাই করুন। MOI দিয়ে হলে চেকলিস্টে IELTS খরচ "বাদ দিন" করে দিলে মোট হিসাব থেকে সরে যাবে।',
    aEn: 'IELTS is not a separate visa requirement; the university sets the language condition. Many English-taught programmes accept an MOI (Medium of Instruction) certificate, while others require IELTS 6.0–6.5. Always check the official programme page before applying. If MOI works for you, exclude the IELTS items in the checklist and they drop out of your total.',
  },
  {
    qBn: 'জার্মানিতে টিউশন ফি আছে কি?',
    qEn: 'Is there tuition fee in Germany?',
    aBn: 'বেশিরভাগ পাবলিক বিশ্ববিদ্যালয়ে টিউশন ফি €০; শুধু সেমিস্টার কন্ট্রিবিউশন (€১৫০–€৪০০, যার মধ্যে সেমিস্টার ট্রান্সপোর্ট টিকেট থাকে) দিতে হয়। ব্যতিক্রম: Baden-Württemberg রাজ্যে নন-ইইউ শিক্ষার্থীদের প্রতি সেমিস্টারে €১,৫০০, আর প্রাইভেট বিশ্ববিদ্যালয়ে ফি অনেক বেশি। তাই টিউশন ফির ডিফল্ট €০ রাখা হয়েছে — প্রযোজ্য হলে নিজে বসান।',
    aEn: 'Most public universities charge €0 tuition; you only pay the semester contribution (€150–€400, including the semester transport ticket). Exceptions: Baden-Württemberg charges non-EU students €1,500 per semester, and private universities cost much more. That is why tuition defaults to €0 here — set it yourself if it applies.',
  },
  {
    qBn: 'বাংলাদেশি শিক্ষার্থীদের কি APS সার্টিফিকেট লাগে?',
    qEn: 'Do Bangladeshi students need an APS certificate?',
    aBn: 'না। APS সার্টিফিকেট মূলত চীন, ভারত ও ভিয়েতনামের শিক্ষার্থীদের জন্য। বাংলাদেশ থেকে আবেদনে APS লাগে না; তবে বিশ্ববিদ্যালয় বা uni-assist অনুযায়ী সত্যায়িত ডকুমেন্ট লাগতে পারে।',
    aEn: 'No. The APS certificate is mainly required for applicants from China, India and Vietnam. Applying from Bangladesh does not need APS, though attested documents may be required by the university or uni-assist.',
  },
  {
    qBn: 'কখন থেকে প্রস্তুতি শুরু করা উচিত?',
    qEn: 'When should I start preparing?',
    aBn: 'ইনটেকের অন্তত ১২ মাস আগে শুরু করা ভালো: ভাষা পরীক্ষা ও ডকুমেন্টে ২–৩ মাস, বিশ্ববিদ্যালয় বাছাই ও আবেদনে ৩–৪ মাস, তারপর ব্লকড একাউন্ট ও ভিসা প্রক্রিয়ায় আরও ৩–৪ মাস লাগতে পারে। টাইমলাইন ট্যাবে আপনার ইনটেক অনুযায়ী ধাপে ধাপে তারিখ দেখতে পাবেন।',
    aEn: 'Start at least 12 months before your intake: 2–3 months for language tests and documents, 3–4 months for shortlisting and applications, then another 3–4 months for the blocked account and visa process. The Timeline tab shows step-by-step dates for your intake.',
  },
];

export function TrustFaq() {
  const { language } = useStore();
  const bn = language === 'bn';

  return (
    <section className="rounded-2xl border border-border/70 bg-card p-5 space-y-3">
      <h2 className="text-base font-bold">
        {bn ? 'সাধারণ প্রশ্ন ও উত্তর' : 'Frequently asked questions'}
      </h2>
      <div className="divide-y divide-border/60">
        {FAQ.map((entry) => (
          <details key={entry.qEn} className="group py-2.5">
            <summary className="flex items-center justify-between gap-3 cursor-pointer text-sm font-medium list-none [&::-webkit-details-marker]:hidden">
              <span>{bn ? entry.qBn : entry.qEn}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed mt-2 pr-6">
              {bn ? entry.aBn : entry.aEn}
            </p>
          </details>
        ))}
      </div>
      <p className="text-xs text-muted-foreground pt-1 flex items-start gap-1.5">
        <MessageSquareWarning className="h-4 w-4 shrink-0 text-primary mt-0.5" />
        <span>
          {bn
            ? 'কোনো ফি বা তথ্য ভুল মনে হলে জানান — প্রতিটি খাতের উৎস ও শেষ যাচাইয়ের তারিখ চেকলিস্টে দেওয়া আছে। '
            : 'Spotted a wrong fee or outdated figure? Every item shows its source and last-verified date in the checklist. '}
          <a
            href="https://github.com/rashelmahmudrabbi/GermanyCostBD/issues"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary font-medium hover:underline"
          >
            {bn ? 'GitHub-এ ফিডব্যাক দিন' : 'Give feedback on GitHub'}
          </a>
        </span>
      </p>
    </section>
  );
}
