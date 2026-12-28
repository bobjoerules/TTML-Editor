/**
 * SpotMatch Engine
 * Find alternate Spotify IDs for the same recording without requiring user login or developer API keys.
 * Adapted from SpotMatch by TheX24 for the Spicy Lyrics community.
 */

import { fetchLyricsRmm } from "$/modules/apple-ttml/api/lyricsRmmClient";
import { checkIsTauri } from "$/modules/spotify/client";

export const TRACK_ID_RE =
	/(?:spotify:track:|open\.spotify\.com\/track\/)?([A-Za-z0-9]{22})/;

export const SPOTIFY_TRACK_ID_REGEX = /^[A-Za-z0-9]{22}$/;

/**
 * Validates if an ID is a genuine 22-character base62 Spotify track ID
 * (and not an Apple Music integer track/album ID or other numeric link).
 */
export function isValidSpotifyTrackId(id: string): boolean {
	return typeof id === "string" && SPOTIFY_TRACK_ID_REGEX.test(id.trim());
}

export interface SpotMatchSourceTrack {
	id: string;
	title: string;
	artists: string[];
	primaryArtist: string;
	album?: string;
	cover?: string;
	durationMs: number;
}

export interface SpotMatchCandidate {
	trackId: string;
	title: string;
	artists: string;
	album: string;
	cover?: string;
	durationMs: number;
	durationDeltaMs: number;
	titleSimilarity: number;
	artistSimilarity: number;
	score: number;
	spotifyUrl: string;
}

export type SpotMatchPreset = "Quick" | "Balanced" | "Deep" | "Exhaustive";

export interface SpotMatchPresetConfig {
	searchPages: number;
	searchRepeats: number;
	globalAlbums: number;
	globalPlaylists: number;
	tracksPerPlaylist: number;
	minimumTitleSimilarity: number;
	variantQueries: boolean;
}

export const SPOTMATCH_PRESETS: Record<SpotMatchPreset, SpotMatchPresetConfig> =
	{
		Quick: {
			searchPages: 1,
			searchRepeats: 1,
			globalAlbums: 0,
			globalPlaylists: 0,
			tracksPerPlaylist: 0,
			minimumTitleSimilarity: 58,
			variantQueries: false,
		},
		Balanced: {
			searchPages: 1,
			searchRepeats: 2,
			globalAlbums: 0,
			globalPlaylists: 0,
			tracksPerPlaylist: 0,
			minimumTitleSimilarity: 58,
			variantQueries: false,
		},
		Deep: {
			searchPages: 1,
			searchRepeats: 3,
			globalAlbums: 0,
			globalPlaylists: 0,
			tracksPerPlaylist: 0,
			minimumTitleSimilarity: 58,
			variantQueries: false,
		},
		Exhaustive: {
			searchPages: 20,
			searchRepeats: 3,
			globalAlbums: 60,
			globalPlaylists: 30,
			tracksPerPlaylist: 500,
			minimumTitleSimilarity: 58,
			variantQueries: true,
		},
	};

const MAX_CONCURRENCY = 12;
const ENTITY_CONCURRENCY = 5;

async function boundedGather<T>(
	operations: Array<() => Promise<T>>,
	limit = MAX_CONCURRENCY,
	onComplete?: (completed: number) => void,
): Promise<T[]> {
	const results = new Array<T>(operations.length);
	let nextIndex = 0;
	let completed = 0;

	const worker = async () => {
		while (true) {
			const idx = nextIndex++;
			if (idx >= operations.length) return;
			results[idx] = await operations[idx]();
			completed++;
			onComplete?.(completed);
		}
	};

	const workers = Array.from(
		{ length: Math.min(limit, Math.max(1, operations.length)) },
		() => worker(),
	);
	await Promise.all(workers);
	return results;
}

export interface SpotMatchOptions {
	preset: SpotMatchPreset;
	minimumScore: number; // 0 - 100, default 60
	maxDurationSeconds: number; // default 10
	exactTitle: boolean; // default false
	stripParentheses?: boolean; // default true
}

export const DEFAULT_OPTIONS: SpotMatchOptions = {
	preset: "Balanced",
	minimumScore: 60,
	maxDurationSeconds: 10,
	exactTitle: false,
	stripParentheses: true,
};

/**
 * Extracts a 22-character Spotify track ID from any URL, URI, or raw ID.
 */
export function extractSpotifyTrackId(value: string): string {
	if (!value || typeof value !== "string") {
		throw new Error("Invalid Spotify track identifier.");
	}
	const match = value.trim().match(TRACK_ID_RE);
	if (!match || !match[1]) {
		throw new Error("Please enter a valid Spotify track ID or track link.");
	}
	return match[1];
}

/**
 * Normalizes text matching SpotMatch's Unicode NFKD normalization,
 * lowercasing, converting '&' to 'and', and stripping non-alphanumerics.
 */
export function normalize(value: string): string {
	if (!value) return "";
	return (
		value
			.normalize("NFKD")
			.replace(/[\u0300-\u036f]/g, "")
			.toLowerCase()
			.replace(/&/g, " and ")
			.match(/[a-z0-9]+/g)
			?.join(" ") || ""
	);
}

/**
 * Sequence similarity ratio between 0.0 and 1.0 (equivalent to Python difflib.SequenceMatcher)
 */
export function similarity(left: string, right: string): number {
	const normLeft = normalize(left);
	const normRight = normalize(right);

	if (normLeft === normRight) return 1.0;
	if (!normLeft || !normRight) return 0.0;

	// Gestalt pattern matching / Ratcliff-Obershelp longest common substring ratio
	const matches = countMatchingChars(normLeft, normRight);
	return (2.0 * matches) / (normLeft.length + normRight.length);
}

function countMatchingChars(s1: string, s2: string): number {
	const stack: Array<[number, number, number, number]> = [
		[0, s1.length, 0, s2.length],
	];
	let matchingChars = 0;

	while (stack.length > 0) {
		const [low1, high1, low2, high2] = stack.pop()!;
		let longest = 0;
		let bestI = low1;
		let bestJ = low2;

		for (let i = low1; i < high1; i++) {
			for (let j = low2; j < high2; j++) {
				let k = 0;
				while (i + k < high1 && j + k < high2 && s1[i + k] === s2[j + k]) {
					k++;
				}
				if (k > longest) {
					longest = k;
					bestI = i;
					bestJ = j;
				}
			}
		}

		if (longest > 0) {
			matchingChars += longest;
			if (low1 < bestI && low2 < bestJ) {
				stack.push([low1, bestI, low2, bestJ]);
			}
			if (bestI + longest < high1 && bestJ + longest < high2) {
				stack.push([bestI + longest, high1, bestJ + longest, high2]);
			}
		}
	}

	return matchingChars;
}

/**
 * Strips parenthetical and bracketed segments from a track title (e.g. "(feat. ...)", "[with ...]", "（...）").
 * If removing parenthetical parts results in an empty string, returns the trimmed original title.
 */
export function stripParentheses(title: string): string {
	if (!title || typeof title !== "string") return "";
	const stripped = title
		.replace(/\s*[\(\uff08][^\)\uff09]*[\)\uff09]?/g, "")
		.replace(/\s*[\[\uff3b][^\]\uff3d]*[\]\uff3d]?/g, "")
		.trim();
	return stripped.length > 0 ? stripped : title.trim();
}

/**
 * Strips common dash-separated edition/soundtrack suffixes (e.g. ` - From The "Home" Soundtrack`, ` - Remastered`)
 * so alternate releases of the same recording still score high on title similarity.
 */
export function stripDashSuffix(title: string): string {
	const noParens = stripParentheses(title);
	const idx = noParens.indexOf(" - ");
	if (idx > 0) {
		const head = noParens.slice(0, idx).trim();
		if (head.length > 0) return head;
	}
	return noParens;
}

function splitArtistsList(artists: string | string[]): string[] {
	const raw = Array.isArray(artists) ? artists : [artists];
	return raw
		.flatMap((entry) => entry.split(/\s*(?:,|&|\bfeat\.?\b|\bft\.?\b|\bwith\b)\s*/i))
		.map((s) => normalize(s))
		.filter(Boolean);
}

/**
 * Computes artist similarity between source artists and candidate artists.
 * Compares individual artist names so featured collaborators don't heavily penalize a match,
 * while unrelated artists (or partial name collisions like "Emilia Rihanna" vs "Rihanna") score low.
 */
export function scoreArtists(
	sourceArtists: string[],
	candidateArtistsStr: string,
): number {
	const srcList = splitArtistsList(sourceArtists);
	const candList = splitArtistsList(candidateArtistsStr);
	if (srcList.length === 0 || candList.length === 0) return 0;

	const fullScore = similarity(srcList.join(" "), candList.join(" "));

	// Average best match for each source artist against candidate artists
	let totalBest = 0;
	for (const src of srcList) {
		let best = 0;
		const srcTokens = new Set(src.split(" ").filter(Boolean));
		for (const cand of candList) {
			if (src === cand) {
				best = 1.0;
				break;
			}
			const sim = similarity(src, cand);
			const candTokens = new Set(cand.split(" ").filter(Boolean));
			let intersection = 0;
			for (const t of srcTokens) {
				if (candTokens.has(t)) intersection++;
			}
			const union = new Set([...srcTokens, ...candTokens]).size;
			const tokenJaccard = union > 0 ? intersection / union : 0;
			const combined = (sim + tokenJaccard) / 2;
			if (combined > best) best = combined;
		}
		totalBest += best;
	}
	const perArtistScore = totalBest / srcList.length;

	// If every source artist has an exact match in candidate artists, reward strongly
	if (perArtistScore === 1.0) {
		return candList.length === srcList.length
			? 1.0
			: Math.max(0.88, fullScore);
	}

	// Blend per-artist best match with full-string similarity to avoid partial-name false positives
	return Math.min(perArtistScore, (perArtistScore + fullScore) / 2);
}

/**
 * Calculates the composite match score between the source track and a candidate:
 * - 55% Title similarity
 * - 30% Artist similarity
 * - 15% Duration similarity (linearly decayed over a 15-second delta window)
 */
export function scoreCandidate(
	source: SpotMatchSourceTrack,
	candidate: {
		id: string;
		title: string;
		artists: string;
		album?: string;
		cover?: string;
		durationMs: number;
	},
): SpotMatchCandidate {
	const sourceArtistsStr = source.artists.join(", ").trim();
	const rawTitleScore = similarity(source.title, candidate.title);
	const cleanTitleScore = similarity(
		stripParentheses(source.title),
		stripParentheses(candidate.title),
	);
	const suffixTitleScore =
		similarity(stripDashSuffix(source.title), stripDashSuffix(candidate.title)) *
		0.96;
	const titleScore = Math.max(rawTitleScore, cleanTitleScore, suffixTitleScore);

	const hasArtists = sourceArtistsStr.length > 0;
	const artistScore = hasArtists
		? scoreArtists(source.artists, candidate.artists)
		: 0;

	const hasDuration = source.durationMs > 0;
	const deltaMs = hasDuration
		? Math.abs(source.durationMs - candidate.durationMs)
		: 0;
	// Duration penalty: 1.0 at 0ms delta, down to 0.0 at 15,000ms delta
	const durationScore = hasDuration ? Math.max(0.0, 1.0 - deltaMs / 15_000) : 0;

	let rawComposite: number;
	if (hasDuration && hasArtists) {
		rawComposite = titleScore * 0.55 + artistScore * 0.3 + durationScore * 0.15;
	} else if (!hasDuration && hasArtists) {
		rawComposite = titleScore * 0.65 + artistScore * 0.35;
	} else if (hasDuration && !hasArtists) {
		rawComposite = titleScore * 0.75 + durationScore * 0.25;
	} else {
		rawComposite = titleScore;
	}

	// Heavily penalize mismatched artists so covers or partial-name collisions don't rank as matches
	if (hasArtists && artistScore < 0.75) {
		const ratio = artistScore / 0.75;
		rawComposite *= ratio * ratio;
	}
	const compositeScore = Math.round(100 * rawComposite);

	return {
		trackId: String(candidate.id || (candidate as any).trackId || ""),
		title: candidate.title,
		artists: candidate.artists,
		album: candidate.album || "Unknown Album",
		cover: candidate.cover,
		durationMs: candidate.durationMs,
		durationDeltaMs: deltaMs,
		titleSimilarity: Math.round(titleScore * 100),
		artistSimilarity: Math.round(artistScore * 100),
		score: Math.min(100, Math.max(0, compositeScore)),
		spotifyUrl: `https://open.spotify.com/track/${candidate.id}`,
	};
}

/**
 * Format a list of selected matches into the Spicy Lyrics bot format: "id1,id2,id3"
 * Optionally prepends the original/source track ID if provided, deduplicating if needed.
 */
export function formatSpicyLyricsIds(
	matches: Array<Pick<SpotMatchCandidate, "trackId">>,
	sourceTrackId?: string | null,
): string {
	const ids: string[] = [];
	if (sourceTrackId) {
		ids.push(sourceTrackId);
	}
	for (const m of matches) {
		if (m.trackId && m.trackId !== sourceTrackId) {
			ids.push(m.trackId);
		}
	}
	return ids.join(",");
}

/**
 * Generates a sanitized suggested filename for saving SpotMatch IDs to a text file.
 */
export function getSpotMatchTxtFileName(
	source?: Partial<SpotMatchSourceTrack> | null,
): string {
	const artist = source?.artists?.join(", ") || source?.primaryArtist || "";
	const title = source?.title || "";
	const baseName =
		artist && title ? `${artist} - ${title}` : title || artist || "spotify-ids";
	const sanitized = baseName.replace(/[/\\?%*:|"<>]/g, "-").trim();
	return `${sanitized || "spotify-ids"}.txt`;
}

/**
 * Formats duration milliseconds into m:ss
 */
export function formatDuration(ms: number | undefined | null): string {
	if (!ms || ms <= 0) return "0:00";
	const totalSecs = Math.round(ms / 1000);
	const mins = Math.floor(totalSecs / 60);
	const secs = totalSecs % 60;
	return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export const SPOTMATCH_WEB_PROXY = "https://proxy.bobjoerules.com/?url=";

/**
 * Native cross-platform HTTP fetcher using Tauri's fetch_url when available,
 * or Cloudflare Worker CORS proxy when running on the web
 */
export async function fetchSafeText(
	url: string,
	headers: Record<string, string> = {},
): Promise<string | null> {
	if (checkIsTauri()) {
		try {
			const { invoke } = await import("@tauri-apps/api/core");
			try {
				return await invoke<string>("fetch_url", { url, headers });
			} catch {
				return await invoke<string>("fetch_apple_ttml", { url });
			}
		} catch {
			// fallback
		}
	}

	// Browser / Web mode: route through proxies to bypass CORS
	const encoded = encodeURIComponent(url);
	const proxies = [
		`${SPOTMATCH_WEB_PROXY}${encoded}`,
		`https://corsproxy.io/?url=${encoded}`,
	];

	for (const proxyUrl of proxies) {
		try {
			const res = await fetch(proxyUrl, { headers });
			if (res.ok) {
				return await res.text();
			}
		} catch (proxyErr) {
			console.warn(`SpotMatch proxy fetch failed for ${proxyUrl}:`, proxyErr);
		}
	}

	// Direct fetch fallback
	try {
		const res = await fetch(url, { headers });
		if (res.ok) {
			return await res.text();
		}
	} catch (e) {
		console.warn(`SpotMatch direct fetch failed for ${url}:`, e);
	}
	return null;
}

/**
 * Session token cache for Spotify Pathfinder queries
 */
let cachedSession: { token: string; expiresAtMs: number } | null = null;

export async function getSpotifyAnonymousToken(): Promise<string | null> {
	const now = Date.now();
	if (cachedSession && now < cachedSession.expiresAtMs - 60_000) {
		return cachedSession.token;
	}

	try {
		// Fetch anonymous session from Spotify Embed page
		const embedHtml = await fetchSafeText(
			"https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC",
		);
		if (embedHtml) {
			const match = embedHtml.match(
				/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/,
			);
			if (match && match[1]) {
				const nextData = JSON.parse(match[1]);
				const session = nextData?.props?.pageProps?.state?.settings?.session;
				if (session?.accessToken) {
					cachedSession = {
						token: session.accessToken,
						expiresAtMs:
							session.accessTokenExpirationTimestampMs || now + 3600_000,
					};
					return session.accessToken;
				}
			}
		}
	} catch (err) {
		console.warn("Failed to get anonymous Spotify token:", err);
	}
	return null;
}

/**
 * Resolve source track details from Spotify Embed or RMM
 */
export async function resolveSourceTrack(
	trackId: string,
): Promise<SpotMatchSourceTrack> {
	// 1. Try Spotify Embed HTML
	try {
		const embedHtml = await fetchSafeText(
			`https://open.spotify.com/embed/track/${trackId}`,
		);
		if (embedHtml) {
			const match = embedHtml.match(
				/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/,
			);
			if (match && match[1]) {
				const nextData = JSON.parse(match[1]);
				const entity = nextData?.props?.pageProps?.state?.data?.entity;
				if (entity) {
					const title = entity.title || entity.name || "";
					const artists = entity.artists?.map(
						(a: { name: string }) => a.name,
					) || [entity.subtitle || "Unknown Artist"];
					const cover =
						entity.visualIdentity?.image?.[2]?.url ||
						entity.visualIdentity?.image?.[0]?.url ||
						entity.visual?.url ||
						entity.coverArt?.sources?.[0]?.url;
					const album = entity.album?.name;
					const durationMs = entity.duration || entity.durationMs || 0;

					if (title) {
						return {
							id: trackId,
							title,
							artists,
							primaryArtist: artists[0] || "",
							album,
							cover,
							durationMs,
						};
					}
				}
			}
		}
	} catch (e) {
		console.warn("Spotify embed resolution failed:", e);
	}

	// 2. Try RMM Revival Lyrics / Metadata endpoint
	try {
		const url = `https://lyrics.rmmreviv.al/lyrics?id=${encodeURIComponent(trackId)}`;
		let rmmJson: string | null = null;
		try {
			const res = await fetchLyricsRmm(url);
			if (res.ok) rmmJson = await res.text();
		} catch {
			// fall through
		}
		if (!rmmJson) {
			rmmJson = await fetchSafeText(url);
		}
		if (rmmJson) {
			const data = JSON.parse(rmmJson);
			if (data && data.name && data.artist) {
				const artists = Array.isArray(data.artistList)
					? data.artistList
					: [data.artist];
				return {
					id: trackId,
					title: data.name,
					artists,
					primaryArtist: artists[0] || data.artist,
					album: data.album,
					cover: data.artwork,
					durationMs: data.duration || 0,
				};
			}
		}
	} catch (e) {
		console.warn("RMM source track lookup failed:", e);
	}

	throw new Error(`Could not load Spotify track details for ID ${trackId}.`);
}

interface PathfinderTrackHit {
	id: string;
	title: string;
	artists: string;
	album: string;
	albumId?: string;
	cover?: string;
	durationMs: number;
}

interface PathfinderSearchResult {
	tracks: PathfinderTrackHit[];
	albumIds: string[];
	playlistIds: string[];
	total: number;
}

/**
 * Searches Spotify's Partner GraphQL catalog
 */
async function searchSpotifyPathfinder(
	searchTerm: string,
	token: string,
	limit = 50,
	offset = 0,
): Promise<PathfinderSearchResult> {
	try {
		const variables = {
			searchTerm,
			offset,
			limit,
			numberOfTopResults: 5,
			includeAudiobooks: false,
			includePreReleases: true,
			includeAlbumPreReleases: false,
			includeAuthors: false,
			includeEpisodeContentRatingsV2: false,
		};
		const q = {
			operationName: "searchDesktop",
			variables: JSON.stringify(variables),
			extensions: JSON.stringify({
				persistedQuery: {
					version: 1,
					sha256Hash:
						"eff59fa0a3d026b88b56fddbcf4bdfa16a186b8175a5c1a358c072e053c2e5b0",
				},
			}),
		};
		const url = `https://api-partner.spotify.com/pathfinder/v1/query?${new URLSearchParams(q).toString()}`;
		const jsonText = await fetchSafeText(url, {
			authorization: `Bearer ${token}`,
		});
		if (jsonText) {
			const res = JSON.parse(jsonText);
			const searchV2 = res?.data?.searchV2;
			const items = searchV2?.tracksV2?.items || [];
			const total = Number(searchV2?.tracksV2?.totalCount ?? items.length) || 0;
			const tracks: PathfinderTrackHit[] = items
				.map((item: any) => {
					const data = item?.item?.data;
					if (!data) return null;
					const trackId = data.uri
						? data.uri.replace("spotify:track:", "")
						: String(data.id || item.id || "");
					if (!isValidSpotifyTrackId(trackId)) return null;
					const title = data.name || "";
					const artists =
						data.artists?.items
							?.map((a: any) => a.profile?.name)
							.filter(Boolean)
							.join(", ") || "";
					const album = data.albumOfTrack?.name || "";
					const albumUri = String(data.albumOfTrack?.uri || "");
					const albumIdMatch = albumUri.match(/([A-Za-z0-9]{22})$/);
					const albumId = albumIdMatch?.[1];
					const cover = data.albumOfTrack?.coverArt?.sources?.[0]?.url;
					const durationMs = data.duration?.totalMilliseconds || 0;
					return {
						id: trackId,
						title,
						artists,
						album,
						albumId,
						cover,
						durationMs,
					};
				})
				.filter(Boolean);

			const albumIds: string[] = [];
			for (const item of searchV2?.albumsV2?.items || []) {
				const uri = String(item?.data?.uri || item?.uri || "");
				const m = uri.match(/([A-Za-z0-9]{22})$/);
				if (m?.[1]) albumIds.push(m[1]);
			}

			const playlistIds: string[] = [];
			for (const item of searchV2?.playlists?.items || []) {
				const uri = String(item?.data?.uri || item?.uri || "");
				const m = uri.match(/([A-Za-z0-9]{22})$/);
				if (m?.[1]) playlistIds.push(m[1]);
			}

			return { tracks, albumIds, playlistIds, total };
		}
	} catch (e) {
		console.warn("Spotify Pathfinder query error:", e);
	}
	return { tracks: [], albumIds: [], playlistIds: [], total: 0 };
}

async function paginatedTrackSearch(
	query: string,
	token: string,
	maximum: number,
	onPage?: (page: number, totalPages: number) => void,
): Promise<PathfinderTrackHit[]> {
	const pageSize = 50;
	const totalPages = Math.max(1, Math.ceil(maximum / pageSize));
	const seen = new Set<string>();
	const tracks: PathfinderTrackHit[] = [];
	let offset = 0;

	while (offset < maximum) {
		const currentPage = Math.floor(offset / pageSize) + 1;
		onPage?.(currentPage, totalPages);
		const res = await searchSpotifyPathfinder(query, token, pageSize, offset);
		if (res.tracks.length === 0) break;
		for (const track of res.tracks) {
			if (!seen.has(track.id)) {
				seen.add(track.id);
				tracks.push(track);
			}
		}
		offset += pageSize;
		if (offset >= Math.min(res.total || maximum, maximum)) break;
	}
	return tracks;
}

async function fetchEmbedTrackList(
	kind: "album" | "playlist",
	id: string,
	maxTracks = 500,
): Promise<PathfinderTrackHit[]> {
	try {
		const html = await fetchSafeText(
			`https://open.spotify.com/embed/${kind}/${id}`,
		);
		if (!html) return [];
		const match = html.match(
			/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/,
		);
		if (!match?.[1]) return [];
		const nextData = JSON.parse(match[1]);
		const entity = nextData?.props?.pageProps?.state?.data?.entity;
		const trackList = Array.isArray(entity?.trackList) ? entity.trackList : [];
		const albumName = kind === "album" ? String(entity?.name || "") : "";
		const cover =
			entity?.visualIdentity?.image?.[2]?.url ||
			entity?.visualIdentity?.image?.[0]?.url ||
			entity?.coverArt?.sources?.[0]?.url;
		return trackList
			.slice(0, maxTracks)
			.map((t: any) => {
				const uri = String(t?.uri || "");
				const m = uri.match(/([A-Za-z0-9]{22})$/);
				const trackId = m?.[1] || "";
				if (!isValidSpotifyTrackId(trackId)) return null;
				return {
					id: trackId,
					title: String(t?.title || ""),
					artists: String(t?.subtitle || ""),
					album: albumName,
					cover,
					durationMs: Number(t?.duration ?? 0) || 0,
				};
			})
			.filter(Boolean) as PathfinderTrackHit[];
	} catch {
		return [];
	}
}

/**
 * Searches RMM Revival database by query
 */
async function searchRmm(query: string): Promise<
	Array<{
		id: string;
		title: string;
		artists: string;
		album: string;
		cover?: string;
		durationMs: number;
	}>
> {
	try {
		const url = `https://lyrics.rmmreviv.al/search?q=${encodeURIComponent(query)}`;
		let jsonText: string | null = null;
		try {
			const res = await fetchLyricsRmm(url);
			if (res.ok) jsonText = await res.text();
		} catch {
			// fall through
		}
		if (!jsonText) {
			jsonText = await fetchSafeText(url);
		}
		if (jsonText) {
			const data = JSON.parse(jsonText);
			if (Array.isArray(data.results)) {
				return data.results
					.map((item: any) => {
						const trackId = item.id || item.trackId || item.track_id;
						if (!trackId || (!item.name && !item.title)) return null;
						return {
							id: String(trackId),
							title: item.name || item.title || "",
							artists: item.artistNames || item.artist || "",
							album: item.album || "",
							cover: item.artwork,
							durationMs: item.duration || 0,
						};
					})
					.filter(Boolean);
			}
		}
	} catch (e) {
		console.warn("RMM search error:", e);
	}
	return [];
}

/**
 * Main SpotMatch search function:
 * Discovers alternate Spotify recordings for the given track, computes match scores,
 * filters against user thresholds, and returns ranked candidates.
 */
export async function findSpotMatches(
	sourceInput: string | SpotMatchSourceTrack,
	options: Partial<SpotMatchOptions> = {},
	onProgress?: (message: string, current: number, total: number) => void,
): Promise<{
	source: SpotMatchSourceTrack;
	matches: SpotMatchCandidate[];
	coverage: string;
}> {
	const opts: SpotMatchOptions = { ...DEFAULT_OPTIONS, ...options };
	const presetConfig =
		SPOTMATCH_PRESETS[opts.preset] ?? SPOTMATCH_PRESETS.Balanced;

	onProgress?.("Reading source track...", 0, 100);
	const source =
		typeof sourceInput === "string"
			? await resolveSourceTrack(extractSpotifyTrackId(sourceInput))
			: sourceInput;

	onProgress?.("Generating candidate queries...", 8, 100);

	// Generate queries following SpotMatch methodology
	const primaryArtist = source.primaryArtist || source.artists[0] || "";
	const allArtists = source.artists.join(" ");
	const album = source.album || "";

	const baseQueries = [
		source.title,
		`${source.title} ${primaryArtist}`.trim(),
		`${source.title} ${allArtists}`.trim(),
	];
	if (album) {
		baseQueries.push(`${source.title} ${album}`.trim());
	}

	const variantTerms = presetConfig.variantQueries
		? [
				"cover",
				"remix",
				"instrumental",
				"live",
				"remaster",
				"karaoke",
				"sped up",
				"slowed",
				"deluxe",
			]
		: opts.preset === "Deep"
			? ["remaster", "deluxe", "live", "edit", "instrumental"]
			: [];
	for (const v of variantTerms) {
		baseQueries.push(`${source.title} ${v}`);
	}

	// Secondary search: remove the parenthetical part (e.g. features like "(feat. ...)")
	const cleanTitle = stripParentheses(source.title);
	if (
		opts.stripParentheses !== false &&
		cleanTitle &&
		cleanTitle.toLowerCase() !== source.title.toLowerCase()
	) {
		baseQueries.push(
			cleanTitle,
			`${cleanTitle} ${primaryArtist}`.trim(),
			`${cleanTitle} ${allArtists}`.trim(),
		);
		if (album) {
			baseQueries.push(`${cleanTitle} ${album}`.trim());
		}
		for (const v of variantTerms) {
			baseQueries.push(`${cleanTitle} ${v}`);
		}
	}

	const queries = Array.from(
		new Set(baseQueries.map((q) => q.trim()).filter((q) => q.length > 0)),
	);

	onProgress?.("Connecting to Spotify catalog...", 12, 100);
	const token = await getSpotifyAnonymousToken();

	const candidatesMap = new Map<string, SpotMatchCandidate>();
	const discoveredAlbumIds: string[] = [];
	const seenAlbums = new Set<string>();
	const discoveredPlaylistIds: string[] = [];
	const seenPlaylists = new Set<string>();

	const considerHit = (hit: PathfinderTrackHit, checkTitleFloor = false) => {
		if (!hit || !isValidSpotifyTrackId(hit.id)) return;
		if (source.id && hit.id === source.id) return;

		if (
			checkTitleFloor &&
			similarity(source.title, hit.title) <
				presetConfig.minimumTitleSimilarity / 100
		) {
			return;
		}

		if (opts.exactTitle) {
			const normHit = normalize(hit.title);
			const normSource = normalize(source.title);
			const normCleanHit = normalize(stripParentheses(hit.title));
			const normCleanSource = normalize(stripParentheses(source.title));
			const isExact =
				normHit === normSource ||
				(normCleanHit.length > 0 &&
					normCleanSource.length > 0 &&
					normCleanHit === normCleanSource);
			if (!isExact) return;
		}

		const scored = scoreCandidate(source, hit);
		if (scored.score < opts.minimumScore) return;
		if (
			source.durationMs > 0 &&
			scored.durationDeltaMs > opts.maxDurationSeconds * 1000
		) {
			return;
		}

		const existing = candidatesMap.get(hit.id);
		if (!existing || scored.score > existing.score) {
			candidatesMap.set(hit.id, scored);
		}
	};

	if (token) {
		const searchLimit = opts.preset === "Quick" ? 15 : 50;
		const searchSpecs: Array<{ pass: number; query: string }> = [];
		for (let pass = 0; pass < presetConfig.searchRepeats; pass++) {
			for (const query of queries) {
				searchSpecs.push({ pass, query });
			}
		}

		const searchResults = await boundedGather(
			searchSpecs.map(
				({ query }) =>
					() =>
						searchSpotifyPathfinder(query, token, searchLimit, 0),
			),
			MAX_CONCURRENCY,
			(done) => {
				const pct = 15 + Math.round((done / searchSpecs.length) * 35);
				onProgress?.(
					`Searching catalog (${done}/${searchSpecs.length})...`,
					pct,
					100,
				);
			},
		);

		for (const res of searchResults) {
			for (const hit of res.tracks) {
				considerHit(hit);
				if (hit.albumId && !seenAlbums.has(hit.albumId)) {
					seenAlbums.add(hit.albumId);
					discoveredAlbumIds.push(hit.albumId);
				}
			}
			for (const albumId of res.albumIds) {
				if (!seenAlbums.has(albumId)) {
					seenAlbums.add(albumId);
					discoveredAlbumIds.push(albumId);
				}
			}
			for (const playlistId of res.playlistIds) {
				if (!seenPlaylists.has(playlistId)) {
					seenPlaylists.add(playlistId);
					discoveredPlaylistIds.push(playlistId);
				}
			}
		}
	}

	let paginatedHits = 0;
	if (token && presetConfig.searchPages > 1) {
		const paginatedQueries = Array.from(
			new Set(
				[
					`${source.title} ${primaryArtist}`.trim(),
					`${primaryArtist} ${source.title}`.trim(),
					source.title.trim(),
				].filter(Boolean),
			),
		);
		const pageLimit = presetConfig.searchPages * 50;
		const totalPasses = presetConfig.searchRepeats;
		let completedPasses = 0;

		const paginatedPasses = await boundedGather(
			Array.from({ length: totalPasses }, (_, passIdx) => async () => {
				const q = paginatedQueries[passIdx % paginatedQueries.length];
				const hits = await paginatedTrackSearch(
					q,
					token,
					pageLimit,
					(page, totalPages) => {
						const pct =
							50 +
							Math.round(
								((completedPasses + page / totalPages) / totalPasses) * 25,
							);
						onProgress?.(
							`Paginated pass ${passIdx + 1}/${totalPasses} · page ${page}/${totalPages}`,
							Math.min(75, pct),
							100,
						);
					},
				);
				completedPasses++;
				return hits;
			}),
			MAX_CONCURRENCY,
		);

		for (const passTracks of paginatedPasses) {
			for (const hit of passTracks) {
				paginatedHits++;
				considerHit(hit);
			}
		}
	}

	let albumsScanned = 0;
	if (presetConfig.globalAlbums > 0 && discoveredAlbumIds.length > 0) {
		const albumTargets = discoveredAlbumIds.slice(0, presetConfig.globalAlbums);
		const albumTrackLists = await boundedGather(
			albumTargets.map(
				(albumId) => () => fetchEmbedTrackList("album", albumId),
			),
			ENTITY_CONCURRENCY,
			(done) => {
				const pct = 75 + Math.round((done / albumTargets.length) * 10);
				onProgress?.(
					`Scanning albums (${done}/${albumTargets.length})...`,
					pct,
					100,
				);
			},
		);
		for (const list of albumTrackLists) {
			if (list.length > 0) albumsScanned++;
			for (const hit of list) {
				considerHit(hit, true);
			}
		}
	}

	let playlistsScanned = 0;
	if (presetConfig.globalPlaylists > 0 && discoveredPlaylistIds.length > 0) {
		const playlistTargets = discoveredPlaylistIds.slice(
			0,
			presetConfig.globalPlaylists,
		);
		const playlistTrackLists = await boundedGather(
			playlistTargets.map(
				(playlistId) => () =>
					fetchEmbedTrackList(
						"playlist",
						playlistId,
						presetConfig.tracksPerPlaylist,
					),
			),
			ENTITY_CONCURRENCY,
			(done) => {
				const pct = 85 + Math.round((done / playlistTargets.length) * 10);
				onProgress?.(
					`Scanning playlists (${done}/${playlistTargets.length})...`,
					pct,
					100,
				);
			},
		);
		for (const list of playlistTrackLists) {
			if (list.length > 0) playlistsScanned++;
			for (const hit of list) {
				considerHit(hit, true);
			}
		}
	}

	onProgress?.("Ranking matches...", 96, 100);

	const matches = Array.from(candidatesMap.values())
		.sort((a, b) => {
			if (b.score !== a.score) return b.score - a.score;
			if (a.durationDeltaMs !== b.durationDeltaMs)
				return a.durationDeltaMs - b.durationDeltaMs;
			const trackIdA = String(a?.trackId ?? "");
			const trackIdB = String(b?.trackId ?? "");
			return trackIdA.localeCompare(trackIdB);
		})
		.slice(0, 1000);

	const coverageParts = [`${presetConfig.searchRepeats} search passes`];
	if (paginatedHits > 0) {
		coverageParts.push(`${paginatedHits} paginated tracks checked`);
	}
	if (albumsScanned > 0) {
		coverageParts.push(`${albumsScanned} albums`);
	}
	if (playlistsScanned > 0) {
		coverageParts.push(`${playlistsScanned} playlists`);
	}
	const coverage = coverageParts.join(", ");

	onProgress?.(`Found ${matches.length} matching recordings.`, 100, 100);

	return { source, matches, coverage };
}
