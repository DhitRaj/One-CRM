import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppLayout } from './components/layout/AppLayout';
import { OverviewDashboard } from './components/overview/OverviewDashboard';
import { InboxView } from './components/inbox/InboxView';
import { CustomerListView } from './components/customers/CustomerListView';
import { BusinessBrainView } from './components/brain/BusinessBrainView';
import { TaskListView } from './components/tasks/TaskListView';
import { AutomationsView } from './components/automations/AutomationsView';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { SettingsView } from './components/settings/SettingsView';

const MainViewContent: React.FC = () => {
  const { activeTab } = useApp();

  switch (activeTab) {
    case 'overview':
      return <OverviewDashboard />;
    case 'inbox':
      return <InboxView />;
    case 'customers':
      return <CustomerListView />;
    case 'brain':
      return <BusinessBrainView />;
    case 'tasks':
      return <TaskListView />;
    case 'automations':
      return <AutomationsView />;
    case 'analytics':
      return <AnalyticsView />;
    case 'settings':
      return <SettingsView />;
    default:
      return <OverviewDashboard />;
  }
};

export function App() {
  return (
    <AppProvider>
      <AppLayout>
        <MainViewContent />
      </AppLayout>
    </AppProvider>
  );
}

export default App;
