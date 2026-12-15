import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider, useApp } from './context/AppContext';
import { AppLayout } from './components/layout/AppLayout';
import { AuthModal } from './components/auth/AuthModal';
import { OverviewDashboard } from './components/overview/OverviewDashboard';
import { InboxView } from './components/inbox/InboxView';
import { CustomerListView } from './components/customers/CustomerListView';
import { BusinessBrainView } from './components/brain/BusinessBrainView';
import { TaskListView } from './components/tasks/TaskListView';
import { AutomationsView } from './components/automations/AutomationsView';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { SettingsView } from './components/settings/SettingsView';

const MainViewContent: React.FC = () => {
  const { activeTab, isAuthModalOpen, setIsAuthModalOpen } = useApp();
  const { isPasswordRecovery, clearPasswordRecovery } = useAuth();

  return (
    <>
      <AuthModal
        isOpen={isAuthModalOpen || isPasswordRecovery}
        onClose={() => {
          clearPasswordRecovery();
          setIsAuthModalOpen(false);
        }}
      />
      {(() => {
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
      })()}
    </>
  );
};

export function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <AppLayout>
          <MainViewContent />
        </AppLayout>
      </AppProvider>
    </AuthProvider>
  );
}

export default App;
