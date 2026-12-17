import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  ArrowUpRight,
  FileText,
  Images,
  Layers,
  LogOut,
  Newspaper,
  ReceiptIndianRupee,
} from 'lucide-react';
import { supabase } from './lib/supabase';
import { ThemeToggle } from './components/ThemeToggle';
import { LoginView } from './components/LoginView';
import { DonationsDesk } from './components/DonationsDesk';
import { NewsManager } from './components/NewsManager';
import { ProgrammesManager } from './components/ProgrammesManager';
import { GalleryManager } from './components/GalleryManager';
import { PoliciesAndSiteManager } from './components/PoliciesAndSiteManager';

type AdminTab = 'donations' | 'news' | 'programmes' | 'gallery' | 'policies';

const TABS: Array<{ id: AdminTab; label: string; icon: typeof ReceiptIndianRupee }> = [
  { id: 'donations', label: 'Donations & Receipts', icon: ReceiptIndianRupee },
  { id: 'news', label: 'News Room', icon: Newspaper },
  { id: 'programmes', label: 'Extra Programmes', icon: Layers },
  { id: 'gallery', label: 'Field Gallery', icon: Images },
  { id: 'policies', label: 'Policies & Contact', icon: FileText },
];

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('donations');

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center font-mono text-xs text-ink-muted">
        Initializing JAGATI Admin Console...
      </div>
    );
  }

  if (!session) {
    return <LoginView />;
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-40 border-b border-rule bg-surface">
        <div className="h-1 bg-gradient-to-r from-saffron via-emerald to-ocean" />
        <div className="w-full px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-20 border border-rule bg-white p-0.5 shrink-0">
              <img
                src={`${import.meta.env.BASE_URL}images/brand/jagati-logo.jpg`}
                alt="JAGATI Foundation"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="leading-none">
              <div className="font-display text-sm sm:text-base font-bold uppercase tracking-[0.06em] text-ink">
                JAGATI Admin Portal
              </div>
              <div className="font-mono text-[10px] text-ocean mt-1 hidden sm:block">
                Signed in: {session.user.email}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <a
              href="https://www.jagatifoundation.org"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 border border-rule bg-canvas px-3 py-2 font-mono text-[11px] uppercase text-ink hover:border-ocean transition-colors"
            >
              <span>Public Site</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-saffron" />
            </a>
            <button
              type="button"
              onClick={() => void supabase.auth.signOut()}
              className="inline-flex items-center gap-1.5 border border-rule bg-canvas px-3 py-2 font-mono text-[11px] uppercase text-ink hover:border-saffron cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5 text-saffron" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="w-full px-4 sm:px-6 lg:px-10 border-t border-rule bg-canvas overflow-x-auto">
          <nav className="flex items-center gap-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative inline-flex items-center gap-2 px-4 py-3 font-display text-xs font-bold uppercase tracking-[0.08em] whitespace-nowrap transition-colors cursor-pointer ${
                    active ? 'text-ocean bg-surface' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? 'text-saffron' : ''}`} />
                  <span>{tab.label}</span>
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-saffron" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-10 py-8">
        {activeTab === 'donations' && <DonationsDesk />}
        {activeTab === 'news' && <NewsManager />}
        {activeTab === 'programmes' && <ProgrammesManager />}
        {activeTab === 'gallery' && <GalleryManager />}
        {activeTab === 'policies' && <PoliciesAndSiteManager />}
      </main>
    </div>
  );
}

export default App;
