import React, { useEffect, useState } from 'react';
import { apiFetch, getToken, setToken } from './lib/api.js';
import AuthPage from './pages/AuthPage.jsx';
import Layout from './components/Layout.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import QuickCheckPage from './pages/QuickCheckPage.jsx';
import MembersPage from './pages/MembersPage.jsx';
import DeathsPage from './pages/DeathsPage.jsx';
import TransactionsPage from './pages/TransactionsPage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [org, setOrg] = useState(null);
  const [booting, setBooting] = useState(true);
  const [activePage, setActivePage] = useState('dashboard');
  const [memberModalTrigger, setMemberModalTrigger] = useState(0);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setBooting(false);
      return;
    }
    apiFetch('/auth/me')
      .then((res) => {
        setUser(res.user);
        setOrg(res.org);
      })
      .catch(() => {
        setToken(null);
      })
      .finally(() => setBooting(false));
  }, []);

  function handleLogout() {
    setToken(null);
    setUser(null);
    setOrg(null);
    setActivePage('dashboard');
  }

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[#fae7b2]">
        Memuatkan e-Khairat Kematian...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthPage
        onAuthSuccess={(u, o) => {
          setUser(u);
          setOrg(o);
          setActivePage('dashboard');
        }}
      />
    );
  }

  return (
    <Layout
      user={user}
      org={org}
      activePage={activePage}
      onNavigate={(page) => {
        setMemberModalTrigger(0);
        setActivePage(page);
      }}
      onLogout={handleLogout}
      onQuickAddMember={() => {
        setActivePage('members');
        setMemberModalTrigger((c) => c + 1);
      }}
    >
      {activePage === 'dashboard' && <DashboardPage org={org} onNavigate={setActivePage} />}
      {activePage === 'quick-check' && <QuickCheckPage user={user} org={org} />}
      {activePage === 'members' && (
        <MembersPage user={user} org={org} openModalTrigger={memberModalTrigger} />
      )}
      {activePage === 'deaths' && <DeathsPage user={user} org={org} onNavigate={setActivePage} />}
      {activePage === 'transactions' && <TransactionsPage user={user} />}
      {activePage === 'reports' && <ReportsPage org={org} />}
      {activePage === 'settings' && (
        <SettingsPage user={user} org={org} onOrgUpdated={setOrg} />
      )}
    </Layout>
  );
}
