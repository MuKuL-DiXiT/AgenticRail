import React from 'react';
import { useAuth } from '../context/AuthContext';
import { LogIn, LogOut, ShoppingBag, BookOpen, Sparkles, Store, Cpu, UserCheck, UploadCloud, ArrowLeftRight } from 'lucide-react';

interface NavbarProps {
  activeTab: 'protocol' | 'marketplace' | 'copilot' | 'merchant' | 'library' | 'profile';
  setActiveTab: (tab: 'protocol' | 'marketplace' | 'copilot' | 'merchant' | 'library' | 'profile') => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab }) => {
  const { user, logout, openAuthModal, ensureMerchant, switchRole } = useAuth();

  const handleUploadVideoClick = async () => {
    const isReady = await ensureMerchant();
    if (!isReady) return;
    setActiveTab('merchant');
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('botbot_open_video_uploader'));
    }, 100);
  };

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
    <nav className="border-b border-[#E5E0D8] bg-[#FAF8F5]/90 backdrop-blur-md sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
        {/* Brand */}
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab('protocol')}>
          <img src="/favicon.svg" alt="BotBot Logo" className="w-8 h-8" />
          <div>
            <div className="font-sans text-base sm:text-lg font-semibold text-[#1F1E1D] tracking-tight flex items-center gap-2">
              BotBot<span className="text-[#DA7756]">.code</span>
            </div>
            <div className="text-[10px] font-mono text-[#78716C] tracking-tight uppercase">
              The Floor Where Machines Trade
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="hidden md:flex items-center gap-1 border border-[#E5E0D8] bg-[#F3EFE7] p-1">
          <button
            onClick={() => setActiveTab('protocol')}
            className={`px-3 py-1.5 text-xs font-mono font-medium uppercase transition flex items-center gap-1.5 ${
              activeTab === 'protocol'
                ? 'bg-[#1F1E1D] text-white'
                : 'text-[#78716C] hover:text-[#1F1E1D] hover:bg-[#EAE4D8]'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 text-[#DA7756]" />
            Protocol
          </button>

          <button
            onClick={() => setActiveTab('marketplace')}
            className={`px-3 py-1.5 text-xs font-mono font-medium uppercase transition flex items-center gap-1.5 ${
              activeTab === 'marketplace'
                ? 'bg-[#1F1E1D] text-white'
                : 'text-[#78716C] hover:text-[#1F1E1D] hover:bg-[#EAE4D8]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Marketplace
          </button>

          <button
            onClick={() => setActiveTab('copilot')}
            className={`px-3 py-1.5 text-xs font-mono font-medium uppercase transition flex items-center gap-1.5 ${
              activeTab === 'copilot'
                ? 'bg-[#1F1E1D] text-white'
                : 'text-[#78716C] hover:text-[#1F1E1D] hover:bg-[#EAE4D8]'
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
                ? 'bg-[#1F1E1D] text-white'
                : 'text-[#78716C] hover:text-[#1F1E1D] hover:bg-[#EAE4D8]'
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
                ? 'bg-[#1F1E1D] text-white'
                : 'text-[#78716C] hover:text-[#1F1E1D] hover:bg-[#EAE4D8]'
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
                  ? 'bg-[#1F1E1D] text-white'
                  : 'text-[#78716C] hover:text-[#1F1E1D] hover:bg-[#EAE4D8]'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-[#DA7756]" />
              Buyer Profile
            </button>
          )}
        </div>

        {/* User Status & Action Buttons */}
        <div className="flex items-center gap-3">
          {/* Prominent Upload Video Course Button in Navbar */}
          <button
            onClick={handleUploadVideoClick}
            className="bg-[#DA7756] hover:bg-[#C86543] text-white font-mono font-semibold text-xs uppercase px-3.5 py-2 border border-[#1F1E1D] flex items-center gap-1.5 transition shadow-sm"
            title="Upload video course lectures directly to Cloudflare R2"
          >
            <UploadCloud className="w-4 h-4" />
            <span className="hidden sm:inline">Upload Videos (R2)</span>
            <span className="sm:hidden">Upload</span>
          </button>

          {user ? (
            <div className="flex items-center gap-2.5">
              <div className="hidden sm:flex flex-col items-end text-right">
                <span className="text-xs font-sans text-[#1F1E1D] font-medium">
                  {user.name || user.email.split('@')[0]}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-mono text-[#DA7756] uppercase font-semibold">
                    [{user.role}]
                  </span>
                  <button
                    onClick={handleToggleRole}
                    title={`Switch role to ${user.role === 'MERCHANT' ? 'BUYER' : 'MERCHANT'}`}
                    className="text-[9px] font-mono text-[#78716C] hover:text-[#1F1E1D] underline flex items-center gap-0.5"
                  >
                    <ArrowLeftRight className="w-2.5 h-2.5" />
                    <span>{user.role === 'MERCHANT' ? 'Buyer Mode' : 'Creator Mode'}</span>
                  </button>
                </div>
              </div>
              <button
                onClick={logout}
                title="Logout"
                className="p-2 border border-[#E5E0D8] hover:border-red-400 hover:text-red-600 text-[#78716C] bg-white transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={openAuthModal}
              className="bg-[#1F1E1D] hover:bg-[#33312E] text-white font-mono font-medium text-xs uppercase px-4 py-2 border border-[#1F1E1D] flex items-center gap-2 transition"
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
