import {
	GeniusApi,
	GeniusResolver,
	isGeniusSongUrl,
} from "$/modules/genius/api/client";
import { LrcLibApi } from "$/modules/lrclib/api/client";
import { LyricallyApi } from "$/modules/lyrically/api/client";
import type { TTMLChecklistEntry } from "./logic";

export interface WordLineCount {
	lines: number;
	words: number;
}

const STORAGE_KEY = "ttmlChecklistWordLineCacheV1";
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_PERSISTED_ENTRIES = 500;
const GENIUS_MIN_INTERVAL_MS = 650;
const GENIUS_COOLDOWN_MS = 60_000;

export const wordLineCountCache = new Map<string, WordLineCount | null>();
const inFlightLookups = new Map<string, Promise<WordLineCount | null>>();

let geniusQueue: Promise<void> = Promise.resolve();
let lastGeniusRequestAt = 0;
let geniusCooldownUntil = 0;

function readPersistedCache(): Record<
	string,
	{ lines: number; words: number; ts: number }
> {
	try {
		if (typeof localStorage === "undefined") return {};
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return {};
		const parsed = JSON.parse(raw);
		return parsed && typeof parsed === "object" ? parsed : {};
	} catch {
		return {};
	}
}

function writePersistedEntry(key: string, value: WordLineCount) {
	try {
		if (typeof localStorage === "undefined") return;
		const now = Date.now();
		const store = readPersistedCache();
		store[key] = { lines: value.lines, words: value.words, ts: now };

		const entries = Object.entries(store).filter(
			([, v]) =>
				v &&
				typeof v.lines === "number" &&
				typeof v.words === "number" &&
				typeof v.ts === "number" &&
				now - v.ts < CACHE_TTL_MS,
		);
		if (entries.length > MAX_PERSISTED_ENTRIES) {
			entries.sort((a, b) => b[1].ts - a[1].ts);
			entries.length = MAX_PERSISTED_ENTRIES;
		}
		localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
	} catch {
		// Ignore storage quota or serialization errors
	}
}

export function getCachedWordLineCount(key: string): WordLineCount | undefined {
	if (wordLineCountCache.has(key)) {
		return wordLineCountCache.get(key) ?? undefined;
	}
	const persisted = readPersistedCache()[key];
	if (
		persisted &&
		typeof persisted.lines === "number" &&
		typeof persisted.words === "number" &&
		Date.now() - persisted.ts < CACHE_TTL_MS
	) {
		const value = { lines: persisted.lines, words: persisted.words };
		wordLineCountCache.set(key, value);
		return value;
	}
	return undefined;
}

export function setCachedWordLineCount(key: string, value: WordLineCount) {
	wordLineCountCache.set(key, value);
	writePersistedEntry(key, value);
}

function isRateLimitError(err: unknown): boolean {
	const msg = err instanceof Error ? err.message : String(err || "");
	return /429|rate\s*limit|too\s*many\s*requests/i.test(msg);
}

async function enqueueGeniusTask<T>(task: () => Promise<T>): Promise<T | null> {
	if (Date.now() < geniusCooldownUntil) {
		return null;
	}

	const run = geniusQueue.then(async () => {
		if (Date.now() < geniusCooldownUntil) {
			return null;
		}
		const waitMs = GENIUS_MIN_INTERVAL_MS - (Date.now() - lastGeniusRequestAt);
		if (waitMs > 0) {
			await new Promise((resolve) => setTimeout(resolve, waitMs));
		}
		if (Date.now() < geniusCooldownUntil) {
			return null;
		}
		lastGeniusRequestAt = Date.now();
		try {
			return await task();
		} catch (err) {
			if (isRateLimitError(err)) {
				geniusCooldownUntil = Date.now() + GENIUS_COOLDOWN_MS;
			}
			throw err;
		}
	});

	geniusQueue = run.then(
		() => undefined,
		() => undefined,
	);
	return run;
}

export function countLinesAndWords(
	lines: { words?: { word: string }[] }[],
): WordLineCount {
	let lineCount = 0;
	let wordCount = 0;
	for (const line of lines) {
		const nonEmptyWords = (line.words ?? []).filter(
			(w) => w.word.trim().length > 0,
		);
		if (nonEmptyWords.length > 0) {
			lineCount++;
			wordCount += nonEmptyWords.length;
		}
	}
	return { lines: lineCount, words: wordCount };
}

export function countPlainLyricsLinesAndWords(text: string): WordLineCount {
	let lineCount = 0;
	let wordCount = 0;
	for (const rawLine of text.split(/\r?\n/)) {
		const trimmed = rawLine.trim();
		if (!trimmed || /^\[[^\]]+\]$/.test(trimmed)) continue;
		const cleaned = trimmed
			.replace(/\[\d{1,2}:\d{2}(?:[.:]\d+)?\]/g, " ")
			.replace(/<\d{1,2}:\d{2}(?:[.:]\d+)?>/g, " ")
			.trim();
		if (!cleaned) continue;
		const words = cleaned.split(/\s+/).filter(Boolean);
		if (words.length > 0) {
			lineCount++;
			wordCount += words.length;
		}
	}
	return { lines: lineCount, words: wordCount };
}

export function getEntryWordLineCacheKey(entry: TTMLChecklistEntry): string {
	return `entry:${entry.source ?? ""}:${entry.sourceId ?? ""}:${entry.song.toLowerCase().trim()}|${entry.artist.toLowerCase().trim()}`;
}

export async function fetchEntryWordLineCount(params: {
	entry: TTMLChecklistEntry;
	geniusApiKey?: string;
}): Promise<WordLineCount | null> {
	const { entry, geniusApiKey } = params;
	const cacheKey = getEntryWordLineCacheKey(entry);
	const cached = getCachedWordLineCount(cacheKey);
	if (cached) return cached;

	const existing = inFlightLookups.get(cacheKey);
	if (existing) return existing;

	const promise = (async (): Promise<WordLineCount | null> => {
		try {
			let lyricsText = "";

			const geniusSongId =
				entry.source === "genius" &&
				entry.sourceId !== undefined &&
				Number.isFinite(Number(entry.sourceId)) &&
				Number(entry.sourceId) > 0
					? Number(entry.sourceId)
					: null;
			const geniusUrl =
				entry.sourceUrl && isGeniusSongUrl(entry.sourceUrl)
					? entry.sourceUrl
					: null;

			if (geniusSongId || geniusUrl) {
				let targetId = geniusSongId;
				if (!targetId && geniusUrl) {
					const resolved = await enqueueGeniusTask(() =>
						GeniusResolver.resolveSong(geniusUrl),
					).catch(() => null);
					if (resolved?.id) targetId = resolved.id;
				}
				if (targetId) {
					lyricsText =
						(await enqueueGeniusTask(() =>
							GeniusApi.getLyrics(targetId),
						).catch(() => "")) ?? "";
				}
			} else if (
				entry.source === "lrclib" &&
				entry.sourceId !== undefined &&
				Number.isFinite(Number(entry.sourceId)) &&
				Number(entry.sourceId) > 0
			) {
				const track = await LrcLibApi.getById(Number(entry.sourceId)).catch(
					() => null,
				);
				lyricsText = track?.plainLyrics || track?.syncedLyrics || "";
			} else if (
				entry.source === "lyrically" &&
				entry.song &&
				entry.artist
			) {
				const track = await LyricallyApi.getLyrics(
					entry.song,
					entry.artist,
				).catch(() => null);
				lyricsText = track?.lyrics || "";
			}

			if (!lyricsText.trim() && entry.song.trim()) {
				const query = [entry.song, entry.artist].filter(Boolean).join(" ").trim();
				const lrcResults = await LrcLibApi.search(query).catch(() => []);
				const match = lrcResults.find(
					(item) => item.plainLyrics || item.syncedLyrics,
				);
				if (match) {
					lyricsText = match.plainLyrics || match.syncedLyrics || "";
				}
			}

			if (!lyricsText.trim() && geniusApiKey?.trim() && entry.song.trim()) {
				const query = [entry.song, entry.artist].filter(Boolean).join(" ").trim();
				const hits =
					(await enqueueGeniusTask(() =>
						GeniusApi.search(query, geniusApiKey.trim()),
					).catch(() => [])) ?? [];
				if (hits[0]?.id) {
					lyricsText =
						(await enqueueGeniusTask(() =>
							GeniusApi.getLyrics(hits[0].id),
						).catch(() => "")) ?? "";
				}
			}

			if (!lyricsText.trim() && entry.song.trim() && entry.artist.trim()) {
				const track = await LyricallyApi.getLyrics(
					entry.song,
					entry.artist,
				).catch(() => null);
				lyricsText = track?.lyrics || "";
			}

			if (!lyricsText.trim()) return null;
			const counts = countPlainLyricsLinesAndWords(lyricsText);
			if (counts.lines <= 0) return null;
			setCachedWordLineCount(cacheKey, counts);
			return counts;
		} finally {
			inFlightLookups.delete(cacheKey);
		}
	})();

	inFlightLookups.set(cacheKey, promise);
	return promise;
}
