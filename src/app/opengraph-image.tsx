import { ImageResponse } from 'next/og';

export const alt = 'GermanyCostBD — Study in Germany Cost Planner';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '72px',
          background: 'linear-gradient(135deg, #082f49 0%, #0284c7 60%, #10b981 130%)',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: 2, opacity: 0.85 }}>
          GERMANYCOSTBD
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 76, fontWeight: 800, lineHeight: 1.1, marginTop: 24 }}>
          <span>Study in Germany</span>
          <span>Cost Planner</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 34, marginTop: 32, opacity: 0.92, lineHeight: 1.4 }}>
          <span>Blocked account €11,904 · IELTS · uni-assist · visa</span>
          <span>Non-recoverable costs vs funds you still own, in BDT</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
