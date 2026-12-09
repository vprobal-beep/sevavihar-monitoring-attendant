import React from 'react';
import { MonitoringAttendantStandbyView } from './views/MonitoringAttendantStandbyView';
import { SupervisorDashboard } from './views/SupervisorDashboard';

export function App() {
  const pathname =
    typeof window !== 'undefined'
      ? window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/'
      : '/';

  const isSupervisorRoute =
    pathname === '/dashboard' || pathname === '/supervisor';

  if (isSupervisorRoute) {
    return <SupervisorDashboard />;
  }

  return <MonitoringAttendantStandbyView />;
}

export default App;
