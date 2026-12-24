import React from 'react';
import { Gamepad2, Home, ShieldCheck, Trophy, User, Wallet } from 'lucide-react';
import { NavView } from '../types';
import { useAuth } from '../context/AuthContext';

interface BottomNavProps {
  activeView: NavView;
  onNavigate: (view: NavView) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeView, onNavigate }) => {
  const { isAdmin } = useAuth();

  const items: { id: NavView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'games', label: 'Games', icon: Gamepad2 },
    { id: 'wallet', label: 'Wallet', icon: Wallet },
    { id: 'ranks', label: 'Ranks', icon: Trophy },
    isAdmin
      ? { id: 'admin', label: 'Admin', icon: ShieldCheck }
      : { id: 'profile', label: 'Account', icon: User },
  ];

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-[#090714]/94 backdrop-blur-lg border-t border-white/[0.08]"
    >
      <div className="grid grid-cols-5 h-full max-w-lg mx-auto">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
                active ? 'text-purple-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
