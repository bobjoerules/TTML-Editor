import {
	fetchLyricsRmm,
	LYRICS_RMM_BASE_URL,
} from "$/modules/apple-ttml/api/lyricsRmmClient";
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

function parseLyricsRmmSyncStatus(rawBody: string): SpicyWordSyncStatus {
	const data = JSON.parse(rawBody) as {
		type?: string;
		syncType?: string;
		source?: string;
		provider?: string;
		ttml?: string;
		lyrics?: string;
		Body?: { Type?: string; type?: string; source?: string };
	};
	const source =
		(typeof data.source === "string" && data.source) ||
		(typeof data.provider === "string" && data.provider) ||
		(typeof data.Body?.source === "string" && data.Body.source) ||
		"lyrics.rmmreviv.al";
	const rawType = (
		data.Body?.Type ??
		data.Body?.type ??
		data.syncType ??
		data.type ??
		""
	)
		.trim()
		.toLowerCase();

	if (rawType === "syllable" || rawType === "word") {
		return { state: "synced", syncType: "Syllable", source };
	}
	if (rawType === "line") {
		return { state: "line-only", syncType: "Line", source };
	}
	if (rawType === "static" || rawType === "plain") {
		return { state: "static", syncType: "Static", source };
	}

	const ttml =
		typeof data.ttml === "string"
			? data.ttml
			: typeof data.lyrics === "string"
				? data.lyrics
				: "";
	if (ttml) {
		if (
			/itunes:timing=["']Word["']/i.test(ttml) ||
			/<span\b[^>]*\bbegin=/i.test(ttml)
		) {
			return { state: "synced", syncType: "Syllable", source };
		}
		if (
			/itunes:timing=["']Line["']/i.test(ttml) ||
			/<p\b[^>]*\bbegin=/i.test(ttml)
		) {
			return { state: "line-only", syncType: "Line", source };
		}
		return { state: "static", syncType: "Static", source };
	}

	return { state: "not-found" };
}

export async function checkSpicyLyricsWordSync(params: {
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

	const url = `${LYRICS_RMM_BASE_URL}/lyrics?id=${encodeURIComponent(trackId)}`;
	try {
		const res = await fetchLyricsRmm(url);
		if (res.status === 404) {
			const result: SpicyWordSyncStatus = { state: "not-found" };
			spicySyncCache.set(params.entry.id, result);
			return result;
		}
		if (!res.ok) {
			return { state: "error", message: `HTTP ${res.status}` };
		}
		const body = await res.text();
		const result = parseLyricsRmmSyncStatus(body);
		spicySyncCache.set(params.entry.id, result);
		return result;
	} catch (err) {
		return {
			state: "error",
			message:
				err instanceof Error
					? err.message
					: "Failed to reach lyrics.rmmreviv.al",
		};
	}
}
