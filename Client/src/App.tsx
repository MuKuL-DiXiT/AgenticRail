import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { MarketplaceView } from './components/MarketplaceView';
import { AgentChatView } from './components/AgentChatView';
import { MerchantDashboardView } from './components/MerchantDashboardView';
import { LibraryView } from './components/LibraryView';
import { BuyerProfileView } from './components/BuyerProfileView';
import { LandingPage } from './components/LandingPage';
import { BlueprintGrid } from './components/BlueprintGrid';
import { useAuth } from './context/AuthContext';

type Tab = 'protocol' | 'marketplace' | 'copilot' | 'merchant' | 'library' | 'profile';

function getInitialTab(): Tab {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  const validTabs: Tab[] = ['protocol', 'marketplace', 'copilot', 'merchant', 'library', 'profile'];
  if (validTabs.includes(hash as Tab)) {
    return hash as Tab;
  }
  const saved = localStorage.getItem('botbot_active_tab');
  if (saved && validTabs.includes(saved as Tab)) {
    return saved as Tab;
  }
  return 'protocol';
}

export const App: React.FC = () => {
  const [activeTab, setActiveTabState] = useState<Tab>(getInitialTab);
  const { user, loading } = useAuth();

  const setActiveTab = (tab: Tab) => {
    setActiveTabState(tab);
    localStorage.setItem('botbot_active_tab', tab);
    window.location.hash = tab;
  };

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '').toLowerCase();
      const validTabs: Tab[] = ['protocol', 'marketplace', 'copilot', 'merchant', 'library', 'profile'];
      if (validTabs.includes(hash as Tab)) {
        setActiveTabState(hash as Tab);
        localStorage.setItem('botbot_active_tab', hash);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    // sync initial hash if not set
    if (!window.location.hash) {
      window.location.hash = activeTab;
    }
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  if (loading && localStorage.getItem('botbot_token')) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] text-[#1F1E1D] flex flex-col font-sans">
        <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="border border-[#E5E0D8] bg-white p-6 font-mono text-xs text-[#78716C] flex items-center gap-3">
            <span className="w-2 h-2 bg-[#DA7756] animate-ping" />
            <span>INITIALIZING SECURE PROTOCOL SESSION...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1F1E1D] flex flex-col font-sans relative overflow-x-hidden">
      {/* Background Architectural Blueprint Grid & 12-Col Lines (matches protocol landing page) */}
      {activeTab !== 'protocol' && <BlueprintGrid className="fixed inset-0 z-0" />}

      {/* Top Navbar */}
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Container */}
      {activeTab === 'protocol' ? (
        <LandingPage
          onEnterMarketplace={() => setActiveTab('marketplace')}
          onOpenStudio={async () => {
            setActiveTab('merchant');
            setTimeout(() => {
              window.dispatchEvent(new CustomEvent('botbot_open_video_uploader'));
            }, 100);
          }}
        />
      ) : (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 relative z-10">
          {activeTab === 'marketplace' && (
            <MarketplaceView onNavigateToLibrary={() => setActiveTab(user?.role === 'MERCHANT' ? 'merchant' : 'library')} />
          )}
          {activeTab === 'copilot' && <AgentChatView />}
          {activeTab === 'merchant' && <MerchantDashboardView />}
          {activeTab === 'library' && (
            user?.role === 'MERCHANT' ? <MerchantDashboardView /> : <LibraryView />
          )}
          {activeTab === 'profile' && (
            user?.role === 'MERCHANT' ? (
              <MerchantDashboardView />
            ) : (
              <BuyerProfileView
                onNavigateToMarketplace={() => setActiveTab('marketplace')}
                onNavigateToLibrary={() => setActiveTab('library')}
              />
            )
          )}
        </main>
      )}

      {/* Footer (only show on inner tabs since protocol has its own payoff section) */}
      {activeTab !== 'protocol' && (
        <footer className="border-t border-[#E5E0D8] bg-[#F3EFE7] py-8 mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 font-sans text-xs text-[#78716C]">
            <div className="flex items-center gap-2.5">
              <img src="/favicon.svg" alt="BotBot Logo" className="w-5 h-5" />
              <span className="font-semibold text-sm text-[#1F1E1D]">BotBot</span>
              <span className="text-[#78716C]">// VIRTUAL COMMERCE RUNTIME</span>
            </div>
            <div className="font-mono text-[11px] text-[#78716C]">
              Fastify/Express • Prisma 7 • Neon DB • Razorpay • Groq
            </div>
          </div>
        </footer>
      )}

      {/* Conversational Onboarding Agent Modal */}
      <AuthModal />
    </div>
  );
};

export default App;
