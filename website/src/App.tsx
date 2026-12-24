import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { FinishedTTMLsPage } from './pages/FinishedTTMLsPage';
import { PublicChecklistPage } from './pages/PublicChecklistPage';
import { StatsPage } from './pages/StatsPage';
import { LiquidPlayerPage } from './pages/LiquidPlayerPage';
import { TermsPage } from './pages/TermsPage';
import { PrivacyPage } from './pages/PrivacyPage';

export type WebsiteTab = 'home' | 'finished' | 'checklist' | 'stats' | 'liquid' | 'terms' | 'privacy';

export const App: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<WebsiteTab>(() => {
    if (typeof window === 'undefined') return 'home';
    const hash = window.location.hash.toLowerCase();
    const path = window.location.pathname.toLowerCase();
    if (hash.includes('stats') || hash.includes('user=') || path.includes('/stats') || path.includes('/user/')) {
      return 'stats';
    } else if (hash.includes('checklist') || path.includes('/checklist')) {
      return 'checklist';
    } else if (hash.includes('finished') || hash.includes('ttmls') || path.includes('/finished') || path.includes('/song/') || path.includes('/track/') || path.includes('/s/')) {
      return 'finished';
    } else if (hash.includes('liquid') || hash.includes('tinko') || path.includes('/liquid')) {
      return 'liquid';
    } else if (hash.includes('terms') || path.includes('/terms') || path.includes('/tos')) {
      return 'terms';
    } else if (hash.includes('privacy') || path.includes('/privacy')) {
      return 'privacy';
    }
    return 'home';
  });

  // Handle URL hash and path routing with automatic upgrade from legacy hashes to clean paths
  useEffect(() => {
    const handleRoute = () => {
      const hash = window.location.hash;
      const lowerHash = hash.toLowerCase();

      // Automatically upgrade legacy hash URLs (#stats, #user=...) to clean paths without reload
      if (lowerHash.startsWith('#stats') || lowerHash.startsWith('#user=')) {
        if (lowerHash.startsWith('#user=')) {
          const uid = hash.replace(/^#user=/i, '');
          window.history.replaceState(null, '', `/user/${uid}`);
        } else {
          window.history.replaceState(null, '', '/stats');
        }
      } else if (lowerHash.startsWith('#checklist')) {
        window.history.replaceState(null, '', '/checklist');
      } else if (lowerHash.startsWith('#finished') || lowerHash.startsWith('#ttmls')) {
        window.history.replaceState(null, '', '/finished');
      } else if (lowerHash.startsWith('#liquid') || lowerHash.startsWith('#tinko')) {
        window.history.replaceState(null, '', '/liquid');
      } else if (lowerHash.startsWith('#terms') || lowerHash.startsWith('#tos')) {
        window.history.replaceState(null, '', '/terms');
      } else if (lowerHash.startsWith('#privacy')) {
        window.history.replaceState(null, '', '/privacy');
      }

      const activePath = window.location.pathname.toLowerCase();
      if (activePath.startsWith('/stats') || activePath.startsWith('/user/') || activePath.startsWith('/u/')) {
        setCurrentTab('stats');
      } else if (activePath.startsWith('/checklist')) {
        setCurrentTab('checklist');
      } else if (activePath.startsWith('/finished') || activePath.startsWith('/song/') || activePath.startsWith('/track/') || activePath.startsWith('/s/')) {
        setCurrentTab('finished');
      } else if (activePath.startsWith('/liquid') || activePath.startsWith('/tinko')) {
        setCurrentTab('liquid');
      } else if (activePath.startsWith('/terms') || activePath.startsWith('/tos')) {
        setCurrentTab('terms');
      } else if (activePath.startsWith('/privacy')) {
        setCurrentTab('privacy');
      } else {
        setCurrentTab('home');
      }
    };

    handleRoute();
    window.addEventListener('hashchange', handleRoute);
    window.addEventListener('popstate', handleRoute);
    return () => {
      window.removeEventListener('hashchange', handleRoute);
      window.removeEventListener('popstate', handleRoute);
    };
  }, []);

  // Synchronize document.title and meta description on tab changes
  useEffect(() => {
    let title = 'TTML Editor — The Premier Syllable-by-Syllable TTML Lyric Editor & Community Hub';
    let desc = 'Official community hub for TTML Editor and Liquid Player. Browse and download community Apple Music syllable TTML lyrics, view creator stats, and get the desktop editor.';
    if (currentTab === 'finished') {
      title = 'Browse Community TTML Lyrics — TTML Editor';
      desc = 'Search, preview, and download community-synced syllable & line Apple Music TTML lyrics directly.';
    } else if (currentTab === 'checklist') {
      title = 'Public TTML Checklist — Planned & In-Progress Lyrics | TTML Editor';
      desc = 'Discover songs currently in progress or planned by community synchronizers. Avoid duplicated efforts and see what Apple Music TTML lyrics are on the way.';
    } else if (currentTab === 'stats') {
      const path = window.location.pathname;
      if (!path.startsWith('/user/') && !path.startsWith('/u/')) {
        title = 'Contributor Stats & Leaderboard — TTML Editor';
        desc = 'Explore lyric synchronization leaderboards, contributor rankings, and creator statistics on TTML Editor.';
      }
    } else if (currentTab === 'liquid') {
      title = 'Liquid Player — Apple Music Style Fluid Lyrics Canvas | TTML Editor';
      desc = 'Sleek Apple Music style desktop & mobile player with fluid, glowing lyrics canvas.';
    } else if (currentTab === 'terms') {
      title = 'Terms of Service — TTML Editor';
      desc = 'Terms of Service for TTML Editor, community hub, and Liquid Player.';
    } else if (currentTab === 'privacy') {
      title = 'Privacy Policy — TTML Editor';
      desc = 'Privacy Policy for TTML Editor, community hub, and Liquid Player.';
    }
    document.title = title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', desc);
    }
  }, [currentTab]);

  const handleSelectTab = (tab: WebsiteTab) => {
    setCurrentTab(tab);
    const targetPath = tab === 'home' ? '/' : `/${tab}`;
    window.history.pushState(null, '', targetPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="app-container">
      {/* Ambient background glows */}
      <div className="bg-glow-1" />
      <div className="bg-glow-2" />

      <Navbar currentTab={currentTab} onSelectTab={handleSelectTab} />

      <main style={{ flex: 1 }}>
        {currentTab === 'home' && <HomePage onNavigate={handleSelectTab} />}
        {currentTab === 'finished' && <FinishedTTMLsPage />}
        {currentTab === 'checklist' && <PublicChecklistPage onNavigateTab={handleSelectTab} />}
        {currentTab === 'stats' && <StatsPage onNavigateTab={handleSelectTab} />}
        {currentTab === 'liquid' && <LiquidPlayerPage />}
        {currentTab === 'terms' && <TermsPage />}
        {currentTab === 'privacy' && <PrivacyPage />}
      </main>

      <Footer onSelectTab={handleSelectTab} />
    </div>
  );
};

export default App;
