const DEFAULT_PORT = 45821;

async function getBridgePort() {
	const { bridgePort } = await chrome.storage.sync.get({
		bridgePort: DEFAULT_PORT,
	});
	const parsed = Number(bridgePort);
	return Number.isFinite(parsed) && parsed > 0 && parsed <= 65535
		? parsed
		: DEFAULT_PORT;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
	if (!message || !message.type) return false;

	if (message.type === "CHECK_BRIDGE_HEALTH") {
		(async () => {
			const port = message.port || (await getBridgePort());
			try {
				const res = await fetch(`http://127.0.0.1:${port}/health`, {
					method: "GET",
				});
				sendResponse({ ok: res.ok, port });
			} catch {
				sendResponse({ ok: false, port });
			}
		})();
		return true;
	}

	if (message.type === "SEND_TO_TTML_EDITOR") {
		(async () => {
			const port = await getBridgePort();
			const payload = message.payload || {};
			try {
				const res = await fetch(`http://127.0.0.1:${port}/review`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						url: payload.url,
						filename: payload.filename || "spicy-lyrics-review.ttml",
						content: payload.content,
					}),
				});
				if (!res.ok) {
					sendResponse({ ok: false, error: `HTTP ${res.status}` });
					return;
				}
				sendResponse({ ok: true });
			} catch {
				sendResponse({ ok: false, error: "TTML Editor isn't open." });
			}
		})();
		return true;
	}

	return false;
});
