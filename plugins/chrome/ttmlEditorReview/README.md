# TTML Editor Review — Chrome Extension

Adds a **Review** button next to `.ttml` download buttons on `https://applications.spicylyrics.org/review/maker/{id}` pages. Clicking it captures the `.ttml` file and sends it straight to **TTML Editor**'s Review Mode via the local bridge (`127.0.0.1:45821`).

## Install (Load Unpacked)
1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this folder:
   `plugins/chrome/ttmlEditorReview`

## Usage
1. Keep the **TTML Editor** desktop app running.
2. Open any `https://applications.spicylyrics.org/review/maker/{id}` page.
3. Click **Review** next to any `.ttml` file attachment.

You can click the extension icon to check connection status or change the bridge port (default `45821`).
