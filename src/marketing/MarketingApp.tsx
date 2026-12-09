import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../App';
import { LookupsProvider } from './lookups';
import Dashboard from './Dashboard';
import Queue from './Queue';
import Bench from './Bench';
import Archive from './Archive';
import Database from './Database';
import DoNotDisturb from './DoNotDisturb';
import Requirements from './Requirements';
import './marketing.css';

/** Routes under /marketing. Only users acting as Marketing get in; everyone else goes back to their home page. */
export default function MarketingApp() {
  const { user } = useAuth();
  if (user?.userType !== 'Marketing') return <Navigate to="/" replace />;
  return (
    <div className="mk">
      <LookupsProvider>
        <Routes>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="queue" element={<Queue />} />
          <Route path="archive" element={<Archive />} />
          <Route path="do-not-disturb" element={<DoNotDisturb />} />
          <Route path="database" element={<Database />} />
          <Route path="requirements" element={<Requirements />} />
          <Route path="bench" element={<Bench />} />
          <Route path="bench/:leadId" element={<Bench />} />
          <Route path="*" element={<Navigate to="/marketing/dashboard" replace />} />
        </Routes>
      </LookupsProvider>
    </div>
  );
}
