import React from 'react';

export const TermsPage: React.FC = () => {
  return (
    <div className="container" style={{ maxWidth: 820, padding: '120px 24px 80px' }}>
      <h1 style={{ fontSize: '2.25rem', fontWeight: 700, marginBottom: 8 }}>Terms of Service</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: 32 }}>Last updated: December 24, 2026</p>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 20, lineHeight: 1.7, color: 'var(--text-secondary, #cbd5e1)' }}>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: 8, color: 'var(--text-primary, #fff)' }}>1. Acceptance of Terms</h2>
          <p>
            By accessing or using TTML Editor, the community website, cloud sync features, or Liquid Player (collectively, the "Service"), you agree to be bound by these Terms of Service. If you do not agree, please do not use the Service.
          </p>
        </div>

        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: 8, color: 'var(--text-primary, #fff)' }}>2. Open-Source License & Acceptable Use</h2>
          <p>
            TTML Editor is open-source software licensed under the GNU Affero General Public License v3.0 (AGPL-3.0). You agree to use the Service only for lawful purposes and in compliance with applicable copyright and intellectual property laws.
          </p>
        </div>

        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: 8, color: 'var(--text-primary, #fff)' }}>3. Community Uploads & Accounts</h2>
          <p>
            If you sign in and publish TTML files, checklists, or profile statistics to the community hub, you confirm that you have the right to share those timing files and metadata. We reserve the right to remove abusive, spam, or infringing content at any time.
          </p>
        </div>

        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: 8, color: 'var(--text-primary, #fff)' }}>4. Third-Party Services</h2>
          <p>
            Optional integrations (such as Genius, Spotify, LRCLIB, Discord Rich Presence, or custom AI endpoints) are governed by their respective third-party terms. Any API keys you provide are used solely on your behalf.
          </p>
        </div>

        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: 8, color: 'var(--text-primary, #fff)' }}>5. Disclaimer & Limitation of Liability</h2>
          <p>
            The Service is provided "AS IS" without warranties of any kind. In no event shall the maintainers or contributors be liable for any indirect, incidental, or consequential damages arising from your use of the Service.
          </p>
        </div>
      </section>
    </div>
  );
};
