import { useState } from 'react';
import { t } from './i18n/en';

type Mode = 'zh' | 'en';

export default function App() {
  const [mode, setMode] = useState<Mode>('zh');

  return (
    <main style={{ maxWidth: 520, margin: '0 auto', padding: 16 }}>
      <h1>{t.appTitle}</h1>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button onClick={() => setMode('zh')} disabled={mode === 'zh'}>
          {t.modeChinese}
        </button>
        <button onClick={() => setMode('en')} disabled={mode === 'en'}>
          {t.modeEnglish}
        </button>
      </div>
      <p>{mode === 'zh' ? t.chinesePlaceholder : t.comingSoon}</p>
    </main>
  );
}