import type { TTMLLyric } from "$/types/ttml";

export const PREVIEW_WINDOW_LABEL = "preview-window";
const CHANNEL_NAME = "amll-preview-sync";
const SENDER_ID = Math.random().toString(36).slice(2);

export interface PreviewStatePayload {
	type: "state";
	lyrics: TTMLLyric;
	coverArtDataUrl: string | null;
	bgFollowsDuet: boolean;
	showArtwork: boolean;
	spicySimple: boolean;
	spicyForceLineSynced: boolean;
	showRomanLines: boolean;
	showTranslationLines: boolean;
	spicyBackgroundMode: string;
	useCustomAccent: boolean;
	customAccentColor: string;
	backgroundMode: string;
}

export interface PreviewTimePayload {
	type: "time";
	currentTime: number;
	playing: boolean;
	duration: number;
	rate: number;
	sentAt: number;
}

export type PreviewCommandPayload =
	| { type: "request-sync" }
	| { type: "seek"; timeSeconds: number }
	| { type: "toggle-play" };

export type PreviewSyncMessage =
	| PreviewStatePayload
	| PreviewTimePayload
	| PreviewCommandPayload;

interface PreviewEnvelope {
	senderId: string;
	payload: PreviewSyncMessage;
}

export function isTauriEnv(): boolean {
	return (
		typeof window !== "undefined" &&
		(Boolean((window as unknown as { __TAURI__?: unknown }).__TAURI__) ||
			Boolean(
				(window as unknown as { __TAURI_INTERNALS__?: unknown })
					.__TAURI_INTERNALS__,
			) ||
			Boolean(import.meta.env.TAURI_ENV_PLATFORM))
	);
}

export function isStandalonePreviewWindow(): boolean {
	if (typeof window === "undefined") return false;
	return new URLSearchParams(window.location.search).get("window") === "preview";
}

function getPreviewWindowUrl(): string {
	const url = new URL(window.location.href);
	url.searchParams.set("window", "preview");
	return url.toString();
}

export async function openPreviewWindow(): Promise<void> {
	if (typeof window === "undefined") return;
	const targetUrl = getPreviewWindowUrl();

	if (isTauriEnv()) {
		try {
			const { WebviewWindow } = await import("@tauri-apps/api/webviewWindow");
			const existing = await WebviewWindow.getByLabel(PREVIEW_WINDOW_LABEL);
			if (existing) {
				await existing.show();
				await existing.setFocus();
				return;
			}
			const win = new WebviewWindow(PREVIEW_WINDOW_LABEL, {
				url: targetUrl,
				title: "SpicyLyrics Preview",
				width: 1000,
				height: 720,
				minWidth: 420,
				minHeight: 360,
				resizable: true,
				center: true,
			});
			win.once("tauri://error", (err) => {
				console.error("Failed to create preview window:", err);
			});
			return;
		} catch (e) {
			console.error("Failed to open Tauri preview window:", e);
		}
	}

	window.open(
		targetUrl,
		"amll-preview-window",
		"popup,width=1000,height=720,resizable=yes",
	);
}

let sharedChannel: BroadcastChannel | null = null;
function getBroadcastChannel(): BroadcastChannel | null {
	if (typeof BroadcastChannel === "undefined") return null;
	if (!sharedChannel) {
		sharedChannel = new BroadcastChannel(CHANNEL_NAME);
	}
	return sharedChannel;
}

export async function sendPreviewMessage(
	payload: PreviewSyncMessage,
): Promise<void> {
	const envelope: PreviewEnvelope = { senderId: SENDER_ID, payload };
	if (isTauriEnv()) {
		try {
			const { emit } = await import("@tauri-apps/api/event");
			await emit(CHANNEL_NAME, envelope);
			return;
		} catch {
			// Fallback to BroadcastChannel below
		}
	}
	getBroadcastChannel()?.postMessage(envelope);
}

export function subscribePreviewMessages(
	handler: (message: PreviewSyncMessage) => void,
): () => void {
	let disposed = false;
	let unlistenTauri: (() => void) | null = null;

	if (isTauriEnv()) {
		void import("@tauri-apps/api/event")
			.then(({ listen }) =>
				listen<PreviewEnvelope>(CHANNEL_NAME, (event) => {
					if (disposed) return;
					const env = event.payload;
					if (!env || env.senderId === SENDER_ID) return;
					handler(env.payload);
				}),
			)
			.then((unlisten) => {
				if (disposed) {
					unlisten();
				} else {
					unlistenTauri = unlisten;
				}
			})
			.catch(() => {});
		return () => {
			disposed = true;
			unlistenTauri?.();
		};
	}

	const channel = getBroadcastChannel();
	const onMessage = (event: MessageEvent<PreviewEnvelope>) => {
		const env = event.data;
		if (!env || env.senderId === SENDER_ID) return;
		handler(env.payload);
	};
	channel?.addEventListener("message", onMessage);
	return () => {
		disposed = true;
		channel?.removeEventListener("message", onMessage);
	};
}

export async function blobUrlToDataUrl(
	url: string | null,
): Promise<string | null> {
	if (!url) return null;
	if (url.startsWith("data:")) return url;
	try {
		const res = await fetch(url);
		const blob = await res.blob();
		return await new Promise<string | null>((resolve) => {
			const reader = new FileReader();
			reader.onload = () =>
				resolve(typeof reader.result === "string" ? reader.result : null);
			reader.onerror = () => resolve(null);
			reader.readAsDataURL(blob);
		});
	} catch {
		return null;
	}
}
