import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import { content, type Dict, type Lang } from './content';
import type { DinnerId } from './data/dinners';
import type { Source } from './analytics';

interface Site { lang: Lang; t: Dict; base: string }
const SiteCtx = createContext<Site | null>(null);

export interface ModalState { open: boolean; source: Source; dinner: DinnerId }
interface Ui {
  modal: ModalState;
  openForm: (source: Source, dinner?: DinnerId) => void;
  closeForm: () => void;
  cookiesOpenSignal: number;
  openCookieSettings: () => void;
}
const UiCtx = createContext<Ui | null>(null);

export function SiteProvider({ lang, base, children }: { lang: Lang; base: string; children: ReactNode }) {
  const [modal, setModal] = useState<ModalState>({ open: false, source: 'header', dinner: 'undecided' });
  const [cookiesOpenSignal, setSignal] = useState(0);
  const openForm = useCallback((source: Source, dinner: DinnerId = 'undecided') => setModal({ open: true, source, dinner }), []);
  const closeForm = useCallback(() => setModal((m) => ({ ...m, open: false })), []);
  const openCookieSettings = useCallback(() => setSignal((n) => n + 1), []);
  return (
    <SiteCtx.Provider value={{ lang, t: content[lang], base }}>
      <UiCtx.Provider value={{ modal, openForm, closeForm, cookiesOpenSignal, openCookieSettings }}>{children}</UiCtx.Provider>
    </SiteCtx.Provider>
  );
}
export function useSite(): Site { const c = useContext(SiteCtx); if (!c) throw new Error('useSite outside SiteProvider'); return c; }
export function useUi(): Ui { const c = useContext(UiCtx); if (!c) throw new Error('useUi outside SiteProvider'); return c; }
