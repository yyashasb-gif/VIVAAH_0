import { useEffect, useState } from 'react';

export interface AiStatusInfo {
  loading: boolean;
  geminiConfigured: boolean;
  model: string | null;
  mode: 'gemini' | 'deterministic-fallback';
}

export function useAiStatus(): AiStatusInfo {
  const [status, setStatus] = useState<AiStatusInfo>({
    loading: true,
    geminiConfigured: false,
    model: null,
    mode: 'deterministic-fallback',
  });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/ai/status')
      .then((res) => res.json())
      .then((data: { geminiConfigured: boolean; model: string | null; mode: 'gemini' | 'deterministic-fallback' }) => {
        if (!cancelled) {
          setStatus({
            loading: false,
            geminiConfigured: Boolean(data.geminiConfigured),
            model: data.model,
            mode: data.mode,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus({
            loading: false,
            geminiConfigured: false,
            model: null,
            mode: 'deterministic-fallback',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return status;
}
