import { extractSpotifyTrackId } from "$/modules/apple-ttml/api/client";
import {
	fetchSafeText,
	getSpotifyAnonymousToken,
} from "$/modules/spotmatch/engine";

const SEARCH_DESKTOP_HASH =
	"eff59fa0a3d026b88b56fddbcf4bdfa16a186b8175a5c1a358c072e053c2e5b0";
const QUERY_ALBUM_TRACKS_HASH =
	"3ea563e1d68f486d8df30f69de9dcedae74c77e684b889ba7408c589d30f7f2e";

const playCountCache = new Map<string, number | null>();
const inFlightRequests = new Map<string, Promise<number | null>>();

export function formatCompactCount(count: number): string {
	if (!Number.isFinite(count) || count < 0) return "0";
	if (count >= 1_000_000_000) {
		return `${(count / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}B`;
	}
	if (count >= 1_000_000) {
		return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
	}
	if (count >= 1_000) {
		return `${(count / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
	}
	return String(count);
}

async function resolveTrackAndAlbum(
	token: string,
	params: { trackId?: string | null; song: string; artist: string },
): Promise<{ trackId: string; albumId: string } | null> {
	if (params.trackId) {
		const trackJson = await fetchSafeText(
			`https://api.spotify.com/v1/tracks/${params.trackId}`,
			{ authorization: `Bearer ${token}` },
		);
		if (trackJson) {
			try {
				const parsed = JSON.parse(trackJson);
				const albumId = parsed?.album?.id;
				if (albumId) {
					return { trackId: params.trackId, albumId };
				}
			} catch {}
		}
	}

	const query = [params.song, params.artist].filter(Boolean).join(" ").trim();
	if (!query) return null;

	const variables = {
		searchTerm: query,
		offset: 0,
		limit: 5,
		numberOfTopResults: 3,
		includeAudiobooks: false,
		includePreReleases: true,
		includeAlbumPreReleases: false,
		includeAuthors: false,
		includeEpisodeContentRatingsV2: false,
	};
	const q = new URLSearchParams({
		operationName: "searchDesktop",
		variables: JSON.stringify(variables),
		extensions: JSON.stringify({
			persistedQuery: {
				version: 1,
				sha256Hash: SEARCH_DESKTOP_HASH,
			},
		}),
	});
	const searchJson = await fetchSafeText(
		`https://api-partner.spotify.com/pathfinder/v1/query?${q.toString()}`,
		{ authorization: `Bearer ${token}` },
	);
	if (!searchJson) return null;

	try {
		const res = JSON.parse(searchJson);
		const items = res?.data?.searchV2?.tracksV2?.items || [];
		for (const item of items) {
			const data = item?.item?.data;
			if (!data) continue;
			const trackId =
				typeof data.uri === "string"
					? data.uri.replace("spotify:track:", "")
					: String(data.id || "");
			const albumUri = data.albumOfTrack?.uri;
			const albumId =
				typeof albumUri === "string"
					? albumUri.replace("spotify:album:", "")
					: "";
			if (trackId && albumId) {
				return { trackId, albumId };
			}
		}
	} catch {}

	return null;
}

export async function resolveSpotifyTrackId(params: {
	source?: string;
	sourceId?: string | number;
	sourceUrl?: string;
	song: string;
	artist: string;
}): Promise<string | null> {
	const rawCandidate =
		params.source === "spotify" && params.sourceId
			? String(params.sourceId)
			: params.sourceUrl || "";
	const directTrackId = rawCandidate
		? extractSpotifyTrackId(rawCandidate)
		: null;
	if (directTrackId) return directTrackId;

	const token = await getSpotifyAnonymousToken();
	if (!token) return null;
	const resolved = await resolveTrackAndAlbum(token, {
		song: params.song,
		artist: params.artist,
	});
	return resolved?.trackId ?? null;
}

export async function fetchSpotifyPlayCount(params: {
	source?: string;
	sourceId?: string | number;
	sourceUrl?: string;
	song: string;
	artist: string;
}): Promise<number | null> {
	const rawCandidate =
		params.source === "spotify" && params.sourceId
			? String(params.sourceId)
			: params.sourceUrl || "";
	const directTrackId = rawCandidate
		? extractSpotifyTrackId(rawCandidate)
		: null;
	const cacheKey =
		directTrackId ||
		`${params.song.toLowerCase().trim()}|${params.artist.toLowerCase().trim()}`;

	if (playCountCache.has(cacheKey)) {
		return playCountCache.get(cacheKey) ?? null;
	}
	const existing = inFlightRequests.get(cacheKey);
	if (existing) return existing;

	const request = (async (): Promise<number | null> => {
		try {
			const token = await getSpotifyAnonymousToken();
			if (!token) return null;

			const resolved = await resolveTrackAndAlbum(token, {
				trackId: directTrackId,
				song: params.song,
				artist: params.artist,
			});
			if (!resolved) return null;

			const q = new URLSearchParams({
				operationName: "queryAlbumTracks",
				variables: JSON.stringify({
					uri: `spotify:album:${resolved.albumId}`,
					offset: 0,
					limit: 300,
				}),
				extensions: JSON.stringify({
					persistedQuery: {
						version: 1,
						sha256Hash: QUERY_ALBUM_TRACKS_HASH,
					},
				}),
			});
			const albumJson = await fetchSafeText(
				`https://api-partner.spotify.com/pathfinder/v1/query?${q.toString()}`,
				{ authorization: `Bearer ${token}` },
			);
			if (!albumJson) return null;

			const parsed = JSON.parse(albumJson);
			const items = parsed?.data?.albumUnion?.tracks?.items ||
				parsed?.data?.album?.tracks?.items ||
				[];
			const targetUri = `spotify:track:${resolved.trackId}`;
			for (const item of items) {
				const track = item?.track;
				if (!track) continue;
				if (
					track.uri === targetUri ||
					track.id === resolved.trackId
				) {
					const count = Number(track.playcount);
					if (Number.isFinite(count) && count >= 0) {
						playCountCache.set(cacheKey, count);
						return count;
					}
				}
			}
			playCountCache.set(cacheKey, null);
			return null;
		} catch {
			playCountCache.set(cacheKey, null);
			return null;
		} finally {
			inFlightRequests.delete(cacheKey);
		}
	})();

	inFlightRequests.set(cacheKey, request);
	return request;
}
