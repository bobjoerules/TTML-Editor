(() => {
	const MARKER = "data-ttml-review-attached";
	const pendingRequests = new Map();
	let reqSeq = 0;

	function showToast(text, variant = "success") {
		let container = document.getElementById("ttml-editor-review-toast-root");
		if (!container) {
			container = document.createElement("div");
			container.id = "ttml-editor-review-toast-root";
			Object.assign(container.style, {
				position: "fixed",
				right: "18px",
				bottom: "18px",
				zIndex: "2147483647",
				display: "flex",
				flexDirection: "column",
				gap: "8px",
				pointerEvents: "none",
				fontFamily:
					'-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
			});
			document.body.appendChild(container);
		}

		const toast = document.createElement("div");
		toast.textContent = text;
		Object.assign(toast.style, {
			padding: "10px 14px",
			borderRadius: "8px",
			fontSize: "13px",
			fontWeight: "500",
			color: "#fff",
			background:
				variant === "error"
					? "rgba(220, 38, 38, 0.95)"
					: "rgba(22, 163, 74, 0.95)",
			boxShadow: "0 8px 24px rgba(0, 0, 0, 0.35)",
			opacity: "0",
			transform: "translateY(6px)",
			transition: "opacity 150ms ease, transform 150ms ease",
		});
		container.appendChild(toast);

		requestAnimationFrame(() => {
			toast.style.opacity = "1";
			toast.style.transform = "translateY(0)";
		});

		setTimeout(() => {
			toast.style.opacity = "0";
			toast.style.transform = "translateY(6px)";
			setTimeout(() => toast.remove(), 180);
		}, 3200);
	}

	function extractTtmlFilename(button) {
		const spans = button.querySelectorAll("span");
		for (const span of spans) {
			const txt = (span.textContent || "").trim();
			if (/\.ttml$/i.test(txt)) return txt;
		}
		const match = (button.textContent || "").match(/[^\s()]+?\.ttml/i);
		return match ? match[0].trim() : null;
	}

	window.addEventListener("message", async (event) => {
		if (event.source !== window || event.origin !== window.location.origin) {
			return;
		}
		const data = event.data;
		if (!data || data.source !== "ttml-editor-review-page") return;

		const entry = pendingRequests.get(data.requestId);
		if (!entry) return;

		if (data.type === "ARMED") {
			entry.sourceButton.click();
			return;
		}

		pendingRequests.delete(data.requestId);
		entry.reviewButton.disabled = false;
		entry.reviewButton.textContent = "Review";

		if (data.type === "CAPTURE_FAILED") {
			showToast(data.error || "Could not capture TTML download.", "error");
			return;
		}

		if (data.type === "CAPTURED") {
			let content = data.content;
			const url = data.url;
			if (!content && url) {
				try {
					const res = await fetch(url, { credentials: "include" });
					if (res.ok) content = await res.text();
				} catch {
					// Let TTML Editor try fetching the URL directly
				}
			}

			const response = await chrome.runtime.sendMessage({
				type: "SEND_TO_TTML_EDITOR",
				payload: {
					url,
					filename: data.filename || entry.filename,
					content,
				},
			});

			if (response?.ok) {
				showToast(
					`Opened "${data.filename || entry.filename}" in TTML Editor Review Mode`,
					"success",
				);
			} else {
				showToast(response?.error || "TTML Editor isn't open.", "error");
			}
		}
	});

	function createReviewButton(sourceButton, filename) {
		const btn = document.createElement("button");
		btn.type = "button";
		btn.textContent = "Review";
		btn.title = `Review ${filename} in TTML Editor`;
		btn.setAttribute("data-ttml-review-btn", "true");
		Object.assign(btn.style, {
			display: "inline-flex",
			alignItems: "center",
			justifyContent: "center",
			minHeight: "44px",
			padding: "8px 14px",
			borderRadius: "8px",
			border: "1px solid rgba(255, 255, 255, 0.14)",
			background: "#5865f2",
			color: "#ffffff",
			fontSize: "14px",
			fontWeight: "600",
			lineHeight: "1",
			cursor: "pointer",
			flexShrink: "0",
			transition: "background 120ms ease, opacity 120ms ease",
		});

		btn.addEventListener("mouseenter", () => {
			if (!btn.disabled) btn.style.background = "#4752c4";
		});
		btn.addEventListener("mouseleave", () => {
			if (!btn.disabled) btn.style.background = "#5865f2";
		});

		btn.addEventListener("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			if (btn.disabled) return;

			const requestId = ++reqSeq;
			btn.disabled = true;
			btn.textContent = "Opening…";
			pendingRequests.set(requestId, {
				sourceButton,
				reviewButton: btn,
				filename,
			});

			window.postMessage(
				{
					source: "ttml-editor-review-content",
					type: "ARM_CAPTURE",
					requestId,
					filename,
				},
				window.location.origin,
			);
		});

		return btn;
	}

	function enhanceTtmlButtons(root = document) {
		const buttons = root.querySelectorAll("button");
		for (const button of buttons) {
			if (
				button.hasAttribute(MARKER) ||
				button.hasAttribute("data-ttml-review-btn")
			) {
				continue;
			}
			const filename = extractTtmlFilename(button);
			if (!filename) continue;

			button.setAttribute(MARKER, "true");
			const reviewBtn = createReviewButton(button, filename);

			const parent = button.parentElement;
			if (!parent) continue;

			// Wrap both buttons side-by-side cleanly
			const row = document.createElement("div");
			row.setAttribute("data-ttml-review-row", "true");
			Object.assign(row.style, {
				display: "inline-flex",
				alignItems: "center",
				gap: "8px",
				flexWrap: "wrap",
				maxWidth: "100%",
			});
			parent.insertBefore(row, button);
			row.appendChild(button);
			row.appendChild(reviewBtn);
		}
	}

	enhanceTtmlButtons();

	let scheduled = false;
	const observer = new MutationObserver(() => {
		if (scheduled) return;
		scheduled = true;
		requestAnimationFrame(() => {
			scheduled = false;
			enhanceTtmlButtons();
		});
	});
	observer.observe(document.documentElement, {
		childList: true,
		subtree: true,
	});
})();
