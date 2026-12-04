import { checkIsTauri } from "$/modules/spotify/client";
import { fetchSafeText } from "$/modules/spotmatch/engine";
import { resolveSpotifyTrackId } from "./spotifyStats";

export type SpicyWordSyncStatus =
	| { state: "synced"; syncType: "Syllable"; source?: string }
	| { state: "line-only"; syncType: "Line"; source?: string }
	| { state: "static"; syncType: "Static"; source?: string }
	| { state: "not-found" }
	| { state: "error"; message: string };

const spicySyncCache = new Map<string, SpicyWordSyncStatus>();

export function getCachedSpicyWordSync(
	entryId: string,
): SpicyWordSyncStatus | undefined {
	return spicySyncCache.get(entryId);
}

function extractAppleMusicTrackId(url?: string): string | null {
	if (!url || !url.includes("music.apple.com")) return null;
	const queryMatch = url.match(/[?&]i=(\d+)/);
	if (queryMatch?.[1]) return queryMatch[1];
	const songMatch = url.match(/music\.apple\.com\/[^/]+\/song\/[^/]+\/(\d+)/);
	if (songMatch?.[1]) return songMatch[1];
	return null;
}

async function fetchSpicyLyricsEndpoint(
	trackId: string,
	apiKey: string,
): Promise<{ ok: true; body: string } | { ok: false; status: number; message: string }> {
	const url = `https://api.spicylyrics.org/v1/lyrics/${encodeURIComponent(trackId)}`;
	const headers = {
		Authorization: `Bearer ${apiKey}`,
	};

	if (checkIsTauri()) {
		try {
			const { invoke } = await import("@tauri-apps/api/core");
			const body = await invoke<string>("fetch_url", { url, headers });
			return { ok: true, body };
		} catch (err) {
			const msg = err instanceof Error ? err.message : String(err);
			const statusMatch = msg.match(/Server returned HTTP (\d+)/);
			const status = statusMatch ? Number(statusMatch[1]) : 0;
			return { ok: false, status, message: msg };
		}
	}

	try {
		const res = await fetch(url, { headers });
		if (!res.ok) {
			return {
				ok: false,
				status: res.status,
				message: `HTTP ${res.status}`,
			};
		}
		const body = await res.text();
		return { ok: true, body };
	} catch (err) {
		const proxied = await fetchSafeText(url, headers);
		if (proxied) {
			return { ok: true, body: proxied };
		}
		return {
			ok: false,
			status: 0,
			message: err instanceof Error ? err.message : "Network error",
		};
	}
}

export async function checkSpicyLyricsWordSync(params: {
	apiKey: string;
	entry: {
		id: string;
		source?: string;
		sourceId?: string | number;
		sourceUrl?: string;
		song: string;
		artist: string;
	};
	force?: boolean;
}): Promise<SpicyWordSyncStatus> {
	const trimmedKey = params.apiKey.trim();
	if (!trimmedKey) {
		return { state: "error", message: "No Spicy Lyrics API key configured" };
	}

	if (!params.force && spicySyncCache.has(params.entry.id)) {
		return spicySyncCache.get(params.entry.id)!;
	}

	const appleTrackId = extractAppleMusicTrackId(params.entry.sourceUrl);
	const trackId =
		appleTrackId ||
		(await resolveSpotifyTrackId({
			source: params.entry.source,
			sourceId: params.entry.sourceId,
			sourceUrl: params.entry.sourceUrl,
			song: params.entry.song,
			artist: params.entry.artist,
		}));

	if (!trackId) {
		return { state: "error", message: "Track ID not found" };
	}

	const response = await fetchSpicyLyricsEndpoint(trackId, trimmedKey);
	if (!response.ok) {
		if (response.status === 404) {
			const result: SpicyWordSyncStatus = { state: "not-found" };
			spicySyncCache.set(params.entry.id, result);
			return result;
		}
		if (response.status === 401 || response.status === 403) {
			return { state: "error", message: "Invalid or unauthorized API key" };
		}
		if (response.status === 429) {
			return { state: "error", message: "Rate limited, try again later" };
		}
		return {
			state: "error",
			message: response.message || "Request failed",
		};
	}

	try {
		const data = JSON.parse(response.body) as {
			Body?: {
				Type?: string;
				type?: string;
				source?: string;
			};
			Type?: string;
			type?: string;
			source?: string;
		};
		const syncType =
			data.Body?.Type ??
			data.Body?.type ??
			(data.Type && data.Type !== "object" ? data.Type : undefined) ??
			(data.type && data.type !== "object" ? data.type : undefined);
		const source =
			typeof data.source === "string"
				? data.source
				: typeof data.Body?.source === "string"
					? data.Body.source
					: undefined;

		let result: SpicyWordSyncStatus;
		if (syncType === "Syllable") {
			result = { state: "synced", syncType: "Syllable", source };
		} else if (syncType === "Line") {
			result = { state: "line-only", syncType: "Line", source };
		} else if (syncType === "Static") {
			result = { state: "static", syncType: "Static", source };
		} else {
			result = { state: "not-found" };
		}

		spicySyncCache.set(params.entry.id, result);
		return result;
	} catch {
		return { state: "error", message: "Invalid response from Spicy Lyrics" };
	}
}
