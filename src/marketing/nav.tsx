import React, { useEffect } from 'react';
import { useCounts, refreshCounts } from './counts';

const icon = (d: React.ReactNode) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);

/** Sidebar entries (Dashboard, Work queue, Work bench, My Notes, My Profile) for the Marketing role only, with the queue/bench counts. */
export function useMarketingNav(user: { userType: string } | null) {
  const isMarketing = user?.userType === 'Marketing';
  const counts = useCounts();
  useEffect(() => {
    if (!isMarketing) return;
    refreshCounts();
    const timer = setInterval(() => { if (!document.hidden) refreshCounts(); }, 60_000);
    return () => clearInterval(timer);
  }, [isMarketing]);
  if (!isMarketing) return [];
  const badge = (n: number, what: string) => <span className="mk-nav-count" aria-label={`${n} ${what}`}>{n}</span>;
  return [
    {
      to: '/marketing/dashboard',
      icon: icon(<><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>),
      label: <>Lead dashboard</>,
      match: (p: string) => p.startsWith('/marketing/dashboard'),
    },
    {
      to: '/marketing/queue',
      icon: icon(<path d="M4 6h16M4 12h16M4 18h10" />),
      label: <>Work queue {counts.loaded && badge(counts.queue, 'in the queue')}</>,
      match: (p: string) => p.startsWith('/marketing/queue'),
    },
    {
      to: '/marketing/bench',
      icon: icon(<><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" /></>),
      label: <>Work bench {counts.loaded && badge(counts.bench, 'on your bench')}</>,
      match: (p: string) => p.startsWith('/marketing/bench'),
    },
    {
      to: '/marketing/archive',
      icon: icon(<><rect x="3" y="4" width="18" height="4" rx="1" /><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4" /></>),
      label: <>Archive {counts.loaded && badge(counts.archived, 'archived')}</>,
      match: (p: string) => p.startsWith('/marketing/archive'),
    },
    {
      to: '/marketing/do-not-disturb',
      icon: icon(<path d="M18 8a6 6 0 0 0-9.3-5M6.3 6.3A6 6 0 0 0 6 8c0 7-3 9-3 9h14M10.3 21a1.9 1.9 0 0 0 3.4 0M2 2l20 20" />),
      label: <>Do Not Disturb {counts.loaded && badge(counts.dnd, 'on the Do Not Disturb list')}</>,
      match: (p: string) => p.startsWith('/marketing/do-not-disturb'),
    },
    {
      to: '/marketing/database',
      icon: icon(<><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></>),
      label: <>Database {counts.loaded && badge(counts.saved, 'saved to the database')}</>,
      match: (p: string) => p.startsWith('/marketing/database'),
    },
    {
      to: '/marketing/requirements',
      icon: icon(<><path d="M9 11l3 3 8-8" /><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" /></>),
      label: <>Requirements</>,
      match: (p: string) => p.startsWith('/marketing/requirements'),
    },
    // the same My Notes and My Profile pages the Employee and Product Manager layouts use
    {
      to: '/notes',
      icon: icon(<><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 13h8M8 17h8" /></>),
      label: <>My Notes</>,
      match: (p: string) => p.startsWith('/notes'),
    },
    {
      to: '/reset-password',
      icon: icon(<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></>),
      label: <>My Profile</>,
      match: (p: string) => p.startsWith('/reset-password'),
    },
  ];
}
