import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  LogIn,
  LogOut,
  ShoppingBag,
  BookOpen,
  Sparkles,
  Store,
  Cpu,
  UserCheck,
  ArrowLeftRight,
  Sun,
  Moon,
} from 'lucide-react';

interface NavbarProps {
  activeTab: 'protocol' | 'marketplace' | 'copilot' | 'merchant' | 'library' | 'profile';
  setActiveTab: (tab: 'protocol' | 'marketplace' | 'copilot' | 'merchant' | 'library' | 'profile') => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab }) => {
  const { user, logout, openAuthModal, ensureMerchant, switchRole } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const handleCreatorStudioClick = async () => {
    if (!user) {
      openAuthModal();
      return;
    }
    if (user.role !== 'MERCHANT') {
      await ensureMerchant();
    }
    setActiveTab('merchant');
  };

  const handleToggleRole = async () => {
    if (!user) return;
    const nextRole = user.role === 'MERCHANT' ? 'BUYER' : 'MERCHANT';
    await switchRole(nextRole);
    setActiveTab(nextRole === 'MERCHANT' ? 'merchant' : 'marketplace');
  };

  return (
    <nav className="border-b border-[#E5E0D8] dark:border-[#2D2C29] bg-[#FAF8F5]/90 dark:bg-[#141413]/90 backdrop-blur-md sticky top-0 z-40 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
        {/* Brand */}
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab('protocol')}>
          <img src="/favicon.svg" alt="Agentic Rail Logo" className="w-8 h-8" />
          <div>
            <div className="font-sans text-base sm:text-lg font-semibold text-[#1F1E1D] dark:text-[#FAF9F5] tracking-tight flex items-center gap-1">
              Agentic<span className="text-[#DA7756]">Rail</span>
            </div>
            <div className="text-[10px] font-mono text-[#78716C] dark:text-[#9E988F] tracking-tight uppercase">
              The Floor Where Machines Trade
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="hidden md:flex items-center gap-1 border border-[#E5E0D8] dark:border-[#2D2C29] bg-[#F3EFE7] dark:bg-[#1A1918] p-1">
          <button
            onClick={() => setActiveTab('protocol')}
            className={`px-3 py-1.5 text-xs font-mono font-medium uppercase transition flex items-center gap-1.5 ${
              activeTab === 'protocol'
                ? 'bg-[#1F1E1D] dark:bg-[#FAF9F5] text-white dark:text-[#141413]'
                : 'text-[#78716C] dark:text-[#9E988F] hover:text-[#1F1E1D] dark:hover:text-[#FAF9F5] hover:bg-[#EAE4D8] dark:hover:bg-[#262523]'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 text-[#DA7756]" />
            Protocol
          </button>

          <button
            onClick={() => setActiveTab('marketplace')}
            className={`px-3 py-1.5 text-xs font-mono font-medium uppercase transition flex items-center gap-1.5 ${
              activeTab === 'marketplace'
                ? 'bg-[#1F1E1D] dark:bg-[#FAF9F5] text-white dark:text-[#141413]'
                : 'text-[#78716C] dark:text-[#9E988F] hover:text-[#1F1E1D] dark:hover:text-[#FAF9F5] hover:bg-[#EAE4D8] dark:hover:bg-[#262523]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Marketplace
          </button>

          <button
            onClick={() => setActiveTab('copilot')}
            className={`px-3 py-1.5 text-xs font-mono font-medium uppercase transition flex items-center gap-1.5 ${
              activeTab === 'copilot'
                ? 'bg-[#1F1E1D] dark:bg-[#FAF9F5] text-white dark:text-[#141413]'
                : 'text-[#78716C] dark:text-[#9E988F] hover:text-[#1F1E1D] dark:hover:text-[#FAF9F5] hover:bg-[#EAE4D8] dark:hover:bg-[#262523]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#DA7756]" />
            AI Copilot
          </button>

          {/* Creator Studio is now always clickable for all users */}
          <button
            onClick={handleCreatorStudioClick}
            className={`px-3 py-1.5 text-xs font-mono font-medium uppercase transition flex items-center gap-1.5 ${
              activeTab === 'merchant'
                ? 'bg-[#1F1E1D] dark:bg-[#FAF9F5] text-white dark:text-[#141413]'
                : 'text-[#78716C] dark:text-[#9E988F] hover:text-[#1F1E1D] dark:hover:text-[#FAF9F5] hover:bg-[#EAE4D8] dark:hover:bg-[#262523]'
            }`}
          >
            <Store className="w-3.5 h-3.5 text-[#DA7756]" />
            Creator Studio
          </button>

          {/* Buyer Navigation Links */}
          <button
            onClick={() => setActiveTab('library')}
            className={`px-3 py-1.5 text-xs font-mono font-medium uppercase transition flex items-center gap-1.5 ${
              activeTab === 'library'
                ? 'bg-[#1F1E1D] dark:bg-[#FAF9F5] text-white dark:text-[#141413]'
                : 'text-[#78716C] dark:text-[#9E988F] hover:text-[#1F1E1D] dark:hover:text-[#FAF9F5] hover:bg-[#EAE4D8] dark:hover:bg-[#262523]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            My Library
          </button>

          {user?.role === 'BUYER' && (
            <button
              onClick={() => setActiveTab('profile')}
              className={`px-3 py-1.5 text-xs font-mono font-medium uppercase transition flex items-center gap-1.5 ${
                activeTab === 'profile'
                  ? 'bg-[#1F1E1D] dark:bg-[#FAF9F5] text-white dark:text-[#141413]'
                  : 'text-[#78716C] dark:text-[#9E988F] hover:text-[#1F1E1D] dark:hover:text-[#FAF9F5] hover:bg-[#EAE4D8] dark:hover:bg-[#262523]'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-[#DA7756]" />
              Buyer Profile
            </button>
          )}
        </div>

        {/* User Status & Action Buttons */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Dark / Light Mode Toggle */}
          <button
            onClick={toggleTheme}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 border border-[#E5E0D8] dark:border-[#2D2C29] bg-white dark:bg-[#1F1E1D] text-[#78716C] dark:text-[#FAF9F5] hover:text-[#DA7756] dark:hover:text-[#DA7756] hover:border-[#DA7756] dark:hover:border-[#DA7756] transition flex items-center justify-center shadow-sm"
          >
            {isDark ? <Sun className="w-4 h-4 text-[#DA7756]" /> : <Moon className="w-4 h-4" />}
          </button>

          {user ? (
            <div className="flex items-center gap-2.5">
              <div className="hidden sm:flex flex-col items-end text-right">
                <span className="text-xs font-sans text-[#1F1E1D] dark:text-[#FAF9F5] font-medium">
                  {user.name || user.email.split('@')[0]}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-mono text-[#DA7756] uppercase font-semibold">
                    [{user.role}]
                  </span>
                  <button
                    onClick={handleToggleRole}
                    title={`Switch role to ${user.role === 'MERCHANT' ? 'BUYER' : 'MERCHANT'}`}
                    className="text-[9px] font-mono text-[#78716C] dark:text-[#9E988F] hover:text-[#1F1E1D] dark:hover:text-[#FAF9F5] underline flex items-center gap-0.5"
                  >
                    <ArrowLeftRight className="w-2.5 h-2.5" />
                    <span>{user.role === 'MERCHANT' ? 'Buyer Mode' : 'Creator Mode'}</span>
                  </button>
                </div>
              </div>
              <button
                onClick={logout}
                title="Logout"
                className="p-2 border border-[#E5E0D8] dark:border-[#2D2C29] hover:border-red-400 dark:hover:border-red-500 hover:text-red-600 dark:hover:text-red-400 text-[#78716C] dark:text-[#9E988F] bg-white dark:bg-[#1F1E1D] transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={openAuthModal}
              className="bg-[#1F1E1D] dark:bg-[#FAF9F5] hover:bg-[#33312E] dark:hover:bg-[#E5E0D8] text-white dark:text-[#141413] font-mono font-medium text-xs uppercase px-4 py-2 border border-[#1F1E1D] dark:border-[#FAF9F5] flex items-center gap-2 transition"
            >
              <LogIn className="w-3.5 h-3.5 text-[#DA7756]" />
              SIGN IN
            </button>
          )}
        </div>
      </div>
    </nav>
  );
};
