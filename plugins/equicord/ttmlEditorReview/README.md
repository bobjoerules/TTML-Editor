# TTML Editor Review Plugin for Equicord / Vencord

Adds a **Review in TTML Editor** button to `.ttml` attachments sent in Discord. Clicking it opens the TTML directly in TTML Editor's **Review Mode** and automatically starts downloading the matching audio track.

## Installation
1. Copy the `ttmlEditorReview` folder into your Equicord/Vencord `src/userplugins/` directory.
2. Rebuild Equicord (`pnpm build`) and enable **TTMLEditorReview** in **Settings -> Plugins**.
3. Keep **TTML Editor** open on your computer (listens on `127.0.0.1:45821`).
