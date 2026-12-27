// The two sheets that slide over the page: joining, and asking the committee something.
// Any component can open them with useSheets(). Their contents load the first time they are needed.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const SheetContext = createContext(null);

export function useSheets() {
  const sheets = useContext(SheetContext);
  if (!sheets) throw new Error('useSheets must be used inside SheetProvider');
  return sheets;
}

export function SheetProvider({ children }) {
  const [open, setOpen] = useState(null); // 'join', 'ask' or nothing
  const [start, setStart] = useState({ tier: '' }); // which membership the person already picked on the page

  // An open sheet is a step in the browser's history, so Back closes it instead of leaving the page.
  const show = useCallback(sheet => {
    if (!window.history.state?.sheet) window.history.pushState({ sheet: true }, '');
    setOpen(sheet);
  }, []);
  const close = useCallback(() => {
    setOpen(null);
    if (window.history.state?.sheet) window.history.back();
  }, []);
  useEffect(() => {
    const back = () => { if (!window.history.state?.sheet) setOpen(null); };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);

  const openJoin = useCallback((tier = '') => {
    setStart({ tier });
    show('join');
  }, [show]);
  const openAsk = useCallback(() => show('ask'), [show]);

  // Links in emails and posts: /?tier=full opens the form with that membership, /#contact the message form.
  useEffect(() => {
    const tier = new URLSearchParams(window.location.search).get('tier');
    if (tier === 'full' || tier === 'social') openJoin(tier);
    else if (window.location.hash === '#contact') openAsk();
  }, [openJoin, openAsk]);

  const value = useMemo(() => ({ open, start, openJoin, openAsk, close }), [open, start, openJoin, openAsk, close]);
  return <SheetContext.Provider value={value}>{children}</SheetContext.Provider>;
}
