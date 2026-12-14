import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import MarketingDashboard, { useMarketingDashboard, MarketingRange } from './MarketingDashboard';
import PmOverview from './PmOverview';

/**
 * PM dashboard shell: "Projects / Engineering" and "Marketing" are separate views, selected via
 * ?view=marketing. The Marketing tab is hidden when the API says marketing is disabled (404) or
 * not permitted (403). This page is only rendered for Product Managers (see App.tsx).
 */
export default function Dashboard() {
  const [params, setParams] = useSearchParams();
  const [range, setRange] = useState<MarketingRange>({ from: '', to: '' });
  const marketing = useMarketingDashboard(range);

  const available = marketing.status !== 'unavailable';
  const view = params.get('view') === 'marketing' && available ? 'marketing' : 'engineering';

  // Tell the top navbar whether the Marketing view exists (it renders the switch).
  useEffect(() => {
    (window as any).__marketingViewAvailable = available;
    window.dispatchEvent(new CustomEvent('dashboard:marketing-available', { detail: available }));
    return () => { (window as any).__marketingViewAvailable = false; window.dispatchEvent(new CustomEvent('dashboard:marketing-available', { detail: false })); };
  }, [available]);

  // A stale ?view=marketing link on a disabled deployment falls back cleanly.
  useEffect(() => {
    if (!available && params.get('view') === 'marketing') { const n = new URLSearchParams(params); n.delete('view'); setParams(n, { replace: true }); }
  }, [available]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {view === 'marketing'
        ? <MarketingDashboard range={range} onRangeChange={setRange} data={marketing.data} status={marketing.status}
            error={marketing.error} updatedAt={marketing.updatedAt} onReload={marketing.reload} />
        : <PmOverview />}
    </>
  );
}
