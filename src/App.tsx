import React from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  GOOGLE_MAPS_API_KEY,
  HAS_VALID_GOOGLE_MAPS_KEY,
} from './components/LiveGoogleMap';
import { MonitoringAttendantStandbyView } from './views/MonitoringAttendantStandbyView';
import { SupervisorDashboard } from './views/SupervisorDashboard';

export function App() {
  const pathname =
    typeof window !== 'undefined'
      ? window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/'
      : '/';

  const isSupervisorRoute =
    pathname === '/dashboard' || pathname === '/supervisor';

  const content = isSupervisorRoute ? (
    <SupervisorDashboard />
  ) : (
    <MonitoringAttendantStandbyView />
  );

  if (!HAS_VALID_GOOGLE_MAPS_KEY) {
    return content;
  }

  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      libraries={['marker']}
      language="en"
      region="IN"
    >
      {content}
    </APIProvider>
  );
}

export default App;
