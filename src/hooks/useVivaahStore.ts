import { useEffect, useState } from 'react';
import { getStoreState, subscribeStore } from '../services/orchestrator';
import type { VivaahStoreState } from '../types/vivaah';

export function useVivaahStore(): VivaahStoreState {
  const [state, setState] = useState<VivaahStoreState>(() => getStoreState());

  useEffect(() => {
    setState(getStoreState());
    return subscribeStore((next) => {
      setState(next);
    });
  }, []);

  return state;
}
