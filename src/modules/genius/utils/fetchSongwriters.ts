import { atom } from "jotai";
import { stripParentheses } from "$/modules/spotmatch/engine";
import { GeniusApi } from "../api/client";

/** Maps a resolved songwriter name (or any of its alternatives) to all candidate names for dropdown selection. */
export const songwriterNameOptionsAtom = atom<Record<string, string[]>>({});

export interface FetchSongwritersOptions {
	geniusApiKey?: string;
	findRealNames?: boolean;
	onProgress?: (message: string, current: number, total: number) => void;
}

export interface ArtistNameResolution {
	selected: string;
	options: string[];
}

/**
 * Resolves an artist's legal/real name candidates from their Genius artist details,
 * picking the longest clean real-name candidate and returning all alternative options.
 */
export function resolveArtistNameCandidates(
	artistName: string,
	artistDetail?: {
		alternate_names?: string[];
		description?: { plain?: string };
	},
): ArtistNameResolution {
	const trimmedArtist = artistName.trim();
	if (!artistDetail) {
		return {
			selected: trimmedArtist,
			options: trimmedArtist ? [trimmedArtist] : [],
		};
	}

	const description = artistDetail.description?.plain || "";
	const altNames = artistDetail.alternate_names || [];

	const cleanExtractedName = (raw: string | undefined): string | null => {
		if (!raw) return null;
		// If there is a dot followed by space and another word, that's likely the end of a sentence
		// e.g. "Aubrey Drake Graham. He is" -> "Aubrey Drake Graham"
		const sentenceSplit = raw.split(/\.\s+/)[0];
		const trimmed = sentenceSplit.replace(/[.,;:!?]+$/, "").trim();
		const words = trimmed.split(/\s+/);
		if (
			words.length >= 2 &&
			words.length <= 5 &&
			words.every((w) => /^[A-Z]/.test(w))
		) {
			return trimmed;
		}
		return null;
	};

	// 1. Try to extract from description using regex
	const bornMatch = description.match(
		/born\s+([A-Z][a-zA-Z.]+(?:\s[A-Z][a-zA-Z.]+){1,4})/,
	);
	const realNameMatch = description.match(
		/real\s+name\s+(?:is\s+)?([A-Z][a-zA-Z.]+(?:\s[A-Z][a-zA-Z.]+){1,4})/i,
	);

	const cleanedBorn = cleanExtractedName(bornMatch?.[1]);
	const cleanedReal = cleanExtractedName(realNameMatch?.[1]);

	// 2. Collect filtered alternate_names
	const forbiddenPrefixes = [
		"King ",
		"The ",
		"Mr. ",
		"aka ",
		"alias ",
		"DJ ",
	];
	const potentialNames = altNames.filter((name) => {
		const isNotStageName =
			!name.toLowerCase().includes(trimmedArtist.toLowerCase()) &&
			!trimmedArtist.toLowerCase().includes(name.toLowerCase());
		const hasGoodWordCount =
			name.split(" ").length >= 2 && name.split(" ").length <= 4;
		const noForbiddenPrefix = !forbiddenPrefixes.some((p) =>
			name.startsWith(p),
		);
		const isCapitalized = name
			.split(" ")
			.every((word) => /^[A-Z]/.test(word));
		const noUrls = !name.includes("http") && !name.includes("www.");

		return (
			isNotStageName &&
			hasGoodWordCount &&
			noForbiddenPrefix &&
			isCapitalized &&
			noUrls
		);
	});

	const realCandidates = Array.from(
		new Set(
			[cleanedBorn, cleanedReal, ...potentialNames]
				.map((n) => n?.trim() || "")
				.filter(Boolean),
		),
	).sort((a, b) => b.length - a.length);

	const selected = realCandidates[0] || trimmedArtist;

	const extraAltNames = altNames
		.map((n) => n.trim())
		.filter((n) => n && !n.includes("http") && !n.includes("www."));

	const options = Array.from(
		new Set([selected, ...realCandidates, trimmedArtist, ...extraAltNames]),
	).filter(Boolean);

	return { selected, options };
}

/**
 * Resolves an artist's legal/real name from their Genius artist details,
 * preferring the longest clean real-name candidate.
 */
export function resolveArtistRealName(
	artistName: string,
	artistDetail?: {
		alternate_names?: string[];
		description?: { plain?: string };
	},
): string {
	return resolveArtistNameCandidates(artistName, artistDetail).selected;
}

/**
 * Fetches songwriter credits for a specific Genius song ID.
 * Returns deduplicated array of songwriter names.
 */
export async function fetchGeniusSongwritersWithOptionsBySongId(
	songId: number,
	options: FetchSongwritersOptions = {},
): Promise<{ songwriters: string[]; nameOptions: Record<string, string[]> }> {
	const { geniusApiKey = "", findRealNames = true, onProgress } = options;

	try {
		const songDetailsRes = await GeniusApi.getSongById(songId, geniusApiKey);
		const song = songDetailsRes?.response?.song;
		if (!song) return { songwriters: [], nameOptions: {} };

		// Collect writer artists
		const artists: { id: number; name: string }[] = [];

		if (Array.isArray(song.writer_artists)) {
			for (const a of song.writer_artists) {
				if (
					a &&
					a.name &&
					!artists.some(
						(existing) => existing.id === a.id || existing.name === a.name,
					)
				) {
					artists.push({ id: a.id, name: a.name });
				}
			}
		}

		// Also check custom_performances for written by / composer / songwriter credits
		if (Array.isArray(song.custom_performances)) {
			for (const perf of song.custom_performances) {
				const label = (perf?.label || "").toLowerCase();
				if (
					label.includes("writer") ||
					label.includes("written") ||
					label.includes("composer") ||
					label.includes("lyricist") ||
					label.includes("author")
				) {
					for (const a of perf?.artists || []) {
						if (
							a &&
							a.name &&
							!artists.some(
								(existing) =>
									existing.id === a.id || existing.name === a.name,
							)
						) {
							artists.push({ id: a.id, name: a.name });
						}
					}
				}
			}
		}

		if (artists.length === 0) {
			return { songwriters: [], nameOptions: {} };
		}

		if (!findRealNames) {
			const songwriters = Array.from(
				new Set(artists.map((a) => a.name.trim())),
			).filter(Boolean);
			return { songwriters, nameOptions: {} };
		}

		const realNames: string[] = [];
		const nameOptions: Record<string, string[]> = {};
		for (let i = 0; i < artists.length; i++) {
			const artist = artists[i];
			onProgress?.(
				`Finding real name for ${artist.name} (${i + 1}/${artists.length})...`,
				i + 1,
				artists.length,
			);

			try {
				const detailRes = await GeniusApi.getArtistById(
					artist.id,
					geniusApiKey,
				);
				const resolved = resolveArtistNameCandidates(
					artist.name,
					detailRes?.response?.artist,
				);
				realNames.push(resolved.selected);
				if (resolved.options.length > 1) {
					for (const opt of resolved.options) {
						nameOptions[opt] = resolved.options;
					}
				}
			} catch (e) {
				console.warn(
					`Failed to resolve real name for artist ${artist.name}:`,
					e,
				);
				realNames.push(artist.name);
			}
		}

		const songwriters = Array.from(
			new Set(realNames.map((n) => n.trim())),
		).filter(Boolean);
		return { songwriters, nameOptions };
	} catch (error) {
		console.warn("fetchGeniusSongwritersBySongId error:", error);
		return { songwriters: [], nameOptions: {} };
	}
}

/**
 * Fetches songwriter credits for a specific Genius song ID.
 * Returns deduplicated array of songwriter names.
 */
export async function fetchGeniusSongwritersBySongId(
	songId: number,
	options: FetchSongwritersOptions = {},
): Promise<string[]> {
	const { songwriters } = await fetchGeniusSongwritersWithOptionsBySongId(
		songId,
		options,
	);
	return songwriters;
}

/**
 * Searches Genius for a track by query and retrieves its songwriters.
 * Strips parenthetical/bracketed features for fallback search if needed.
 */
export async function fetchGeniusSongwritersWithOptionsByQuery(
	query: string,
	options: FetchSongwritersOptions = {},
): Promise<SongwritersWithOptionsResult> {
	const rawQuery = query?.trim();
	if (!rawQuery) return { songwriters: [], optionsByName: {} };

	const searchAndFetch = async (
		q: string,
	): Promise<SongwritersWithOptionsResult> => {
		try {
			const res = await GeniusApi.search(q, options.geniusApiKey || "");
			const hits = res?.response?.hits;
			if (hits && hits.length > 0) {
				for (const hit of hits) {
					const songId = hit?.result?.id;
					if (songId) {
						const result = await fetchGeniusSongwritersWithOptionsBySongId(
							songId,
							options,
						);
						if (result.songwriters.length > 0) {
							return result;
						}
					}
				}
			}
		} catch (err) {
			console.warn(`Genius search failed for query "${q}":`, err);
		}
		return { songwriters: [], optionsByName: {} };
	};

	const primaryResult = await searchAndFetch(rawQuery);
	if (primaryResult.songwriters.length > 0) {
		return primaryResult;
	}

	const stripped = stripParentheses(rawQuery);
	if (stripped && stripped !== rawQuery) {
		const secondaryResult = await searchAndFetch(stripped);
		if (secondaryResult.songwriters.length > 0) {
			return secondaryResult;
		}
	}

	return { songwriters: [], optionsByName: {} };
}

export async function fetchGeniusSongwritersByQuery(
	query: string,
	options: FetchSongwritersOptions = {},
): Promise<string[]> {
	const { songwriters } = await fetchGeniusSongwritersWithOptionsByQuery(
		query,
		options,
	);
	return songwriters;
}
