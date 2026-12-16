import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'GermanyCostBD — Study in Germany Cost Planner',
    short_name: 'GermanyCostBD',
    description:
      'Cost planner and preparation tracker for Bangladeshi students heading to Germany: blocked account, visa, IELTS and uni-assist fees with live EUR/BDT rates.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0284c7',
    lang: 'bn',
    icons: [
      {
        src: '/favicon.ico',
        sizes: 'any',
        type: 'image/x-icon',
      },
    ],
  };
}
