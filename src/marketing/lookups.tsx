import React from 'react';
import { Lookups, mk } from './marketingApi';
import { LookupsCtx } from './lookupsContext';
import { useLoad } from './helpers';
import { ErrorBox, Loading } from './ui';

const STATUS_ORDER = ['New', 'Contacted', 'Replied', 'Interested', 'Demo', 'Contract', 'Pilot', 'Client', 'Declined (Not Interested)', 'Do Not Disturb', 'Archive', 'Save to DB'];

/** Loads the fixed lists (stages, channels, campaigns, ...) once from GET /lookups. Nothing is hard-coded. */
export const LookupsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { data, error, loading, reload } = useLoad<Lookups>(() => mk.lookups(), []);
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox error={error} onRetry={reload} />;
  // Status dropdown order. "Closed" is no longer offered; the server list is used as-is when it already has every stage.
  const openStages = STATUS_ORDER.every(s => data.openStages?.includes(s))
    ? data.openStages.filter(s => s !== 'Closed')
    : STATUS_ORDER;
  return <LookupsCtx.Provider value={{ ...data, openStages }}>{children}</LookupsCtx.Provider>;
};
