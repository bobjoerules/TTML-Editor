import React from 'react';

export const PrivacyPage: React.FC = () => {
  return (
    <div className="container" style={{ maxWidth: 820, padding: '120px 24px 80px' }}>
      <h1 style={{ fontSize: '2.25rem', fontWeight: 700, marginBottom: 8 }}>Privacy Policy</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: 32 }}>Last updated: December 24, 2026</p>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 20, lineHeight: 1.7, color: 'var(--text-secondary, #cbd5e1)' }}>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: 8, color: 'var(--text-primary, #fff)' }}>1. Information We Collect</h2>
          <p>
            TTML Editor stores your preferences, autosaves, and local project timers on your own device using local browser storage / IndexedDB. If you choose to create a Cloud Account, we store your authentication identifier, display name, profile photo URL, uploaded TTML files, checklist items, and synchronization statistics.
          </p>
        </div>

        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: 8, color: 'var(--text-primary, #fff)' }}>2. Local Audio & File Processing</h2>
          <p>
            Audio files and local TTML files you open in the editor are processed locally on your device. They are not uploaded to our servers unless you explicitly choose to save or publish a TTML or attached audio track to Cloud Storage.
          </p>
        </div>

        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: 8, color: 'var(--text-primary, #fff)' }}>3. API Keys & Third-Party Requests</h2>
          <p>
            Optional API keys you enter (such as Genius or OpenAI-compatible AI keys) are stored locally on your device and sent only to the service endpoint you configure.
          </p>
        </div>

        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: 8, color: 'var(--text-primary, #fff)' }}>4. Public Community Data</h2>
          <p>
            If you mark uploaded TTMLs, checklists, or stats as public, that content and your chosen display name may be visible on the Finished TTMLs, Public Checklist, and Stats pages.
          </p>
        </div>

        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: 8, color: 'var(--text-primary, #fff)' }}>5. Data Deletion & Contact</h2>
          <p>
            You can delete your cloud-saved TTMLs and checklist entries from within the app at any time, or reach out via our GitHub repository for assistance with account removal.
          </p>
        </div>
      </section>
    </div>
  );
};
