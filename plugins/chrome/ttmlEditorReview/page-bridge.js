(() => {
	if (window.__ttmlEditorReviewBridgeInstalled) return;
	window.__ttmlEditorReviewBridgeInstalled = true;

	let pendingCapture = null;
	const blobMap = new Map();

	const origCreateObjectURL = URL.createObjectURL.bind(URL);
	URL.createObjectURL = function (obj) {
		const url = origCreateObjectURL(obj);
		if (pendingCapture && obj instanceof Blob) {
			blobMap.set(url, obj);
			if (blobMap.size > 20) {
				const firstKey = blobMap.keys().next().value;
				blobMap.delete(firstKey);
			}
		}
		return url;
	};

	const origAnchorClick = HTMLAnchorElement.prototype.click;
	HTMLAnchorElement.prototype.click = function () {
		if (pendingCapture && this.hasAttribute("download")) {
			const dlName = this.getAttribute("download") || "";
			const href = this.getAttribute("href") || this.href || "";
			const looksLikeTtml =
				/\.ttml$/i.test(dlName) ||
				/\.ttml(\?|$)/i.test(href) ||
				blobMap.has(href);
			if (looksLikeTtml) {
				const capture = pendingCapture;
				clearPending();
				const blob = blobMap.get(href);
				const filename = dlName || capture.filename || "spicy-lyrics-review.ttml";
				if (blob) {
					blob
						.text()
						.then((content) => {
							window.postMessage(
								{
									source: "ttml-editor-review-page",
									type: "CAPTURED",
									requestId: capture.requestId,
									filename,
									content,
								},
								window.location.origin,
							);
						})
						.catch(() => {
							window.postMessage(
								{
									source: "ttml-editor-review-page",
									type: "CAPTURE_FAILED",
									requestId: capture.requestId,
									error: "Could not read downloaded TTML blob.",
								},
								window.location.origin,
							);
						});
				} else if (href) {
					window.postMessage(
						{
							source: "ttml-editor-review-page",
							type: "CAPTURED",
							requestId: capture.requestId,
							filename,
							url: href,
						},
						window.location.origin,
					);
				}
				return; // suppress browser file download
			}
		}
		return origAnchorClick.apply(this, arguments);
	};

	function clearPending() {
		if (pendingCapture?.timer) {
			clearTimeout(pendingCapture.timer);
		}
		pendingCapture = null;
	}

	window.addEventListener("message", (event) => {
		if (event.source !== window || event.origin !== window.location.origin) {
			return;
		}
		const data = event.data;
		if (!data || data.source !== "ttml-editor-review-content") return;

		if (data.type === "ARM_CAPTURE") {
			clearPending();
			const requestId = data.requestId;
			const timer = setTimeout(() => {
				if (pendingCapture?.requestId === requestId) {
					clearPending();
					window.postMessage(
						{
							source: "ttml-editor-review-page",
							type: "CAPTURE_FAILED",
							requestId,
							error: "Timed out waiting for the TTML download.",
						},
						window.location.origin,
					);
				}
			}, 8000);
			pendingCapture = {
				requestId,
				filename: data.filename || "spicy-lyrics-review.ttml",
				timer,
			};
			window.postMessage(
				{
					source: "ttml-editor-review-page",
					type: "ARMED",
					requestId,
				},
				window.location.origin,
			);
		}
	});
})();
