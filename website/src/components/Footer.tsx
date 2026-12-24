import React from 'react';
import { ExternalLink } from 'lucide-react';
import { GithubIcon } from './GithubIcon';
import { LiquidPlayerIcon } from './LiquidPlayerIcon';

import type { WebsiteTab } from '../App';

interface FooterProps {
  onSelectTab: (tab: WebsiteTab) => void;
}

export const Footer: React.FC<FooterProps> = ({ onSelectTab }) => {
  return (
    <footer className="footer">
      <div className="container footer-content">
        <div className="footer-info">
          <div className="nav-brand" onClick={() => onSelectTab('home')}>
            <img
              src="/logo.svg"
              alt="TTML Editor Logo"
              style={{ width: 26, height: 26, objectFit: 'contain' }}
            />
            <span style={{ fontSize: 17 }}>TTML Editor</span>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>
            The premier syllable-by-syllable TTML lyric timing and visual editor.
          </p>
        </div>

        <div className="footer-links">
          <button type="button" className="footer-link" onClick={() => onSelectTab('home')}>
            Home
          </button>
          <button type="button" className="footer-link" onClick={() => onSelectTab('finished')}>
            Finished TTMLs
          </button>
          <button type="button" className="footer-link" onClick={() => onSelectTab('checklist')}>
            Public Checklist
          </button>
          <button type="button" className="footer-link" onClick={() => onSelectTab('stats')}>
            Stats & Profiles
          </button>
          <button type="button" className="footer-link" onClick={() => onSelectTab('liquid')}>
            Liquid Player
          </button>
          <button type="button" className="footer-link" onClick={() => onSelectTab('terms')}>
            Terms of Service
          </button>
          <button type="button" className="footer-link" onClick={() => onSelectTab('privacy')}>
            Privacy Policy
          </button>
          <a
            href="https://ttmleditor.com"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-link"
          >
            <ExternalLink size={13} />
            Web App (Browser)
          </a>
          <a
            href="https://github.com/bobjoerules/TTML-Editor"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-link"
          >
            <GithubIcon size={14} />
            Repository
          </a>
          <a
            href="https://github.com/bobjoerules/Liquid-Player"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-link"
          >
            <LiquidPlayerIcon size={14} />
            Liquid Player Repo
          </a>
        </div>
      </div>
    </footer>
  );
};
