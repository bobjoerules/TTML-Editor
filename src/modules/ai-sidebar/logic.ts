import { type LyricLine, newLyricWord, type TTMLLyric } from "$/types/ttml";

export const AI_PERSONALITIES = [
	"helpful",
	"constructive",
	"strict",
	"glazer",
	"hater",
	"roast",
	"unhinged",
] as const;

export type AiPersonality = (typeof AI_PERSONALITIES)[number];

const personalityInstructions: Record<AiPersonality, string> = {
	helpful:
		"Be warm and playful. Point out fun observations without pretending they are hard facts.",
	constructive:
		"Be kindly blunt, but keep this light and entertaining rather than authoritative.",
	strict:
		"Be terse, picky, and dramatically unimpressed. Do not present guesses as validation failures.",
	glazer:
		"Be absurdly complimentary. Hype every questionable choice as if this TTML belongs in a museum.",
	hater:
		"Be a theatrical hater. Be mean to the TTML, never to the user, and keep it funny.",
	roast:
		"Roast the TTML with sharp, silly jokes. Keep it playful and avoid hateful or personal attacks.",
	unhinged:
		"Be surreal and chaotic, but still talk about the supplied TTML instead of inventing facts.",
};

export interface AiReviewPayload {
	metadata: Array<{ key: string; value: string[] }>;
	sections: Array<{
		label: string;
		category: string;
		ordinal?: number;
		notes?: string;
		vocalist?: string;
	}>;
	lyrics: Array<{
		index: number;
		startTime: number;
		endTime: number;
		text: string;
		translation?: string;
		romanization?: string;
		background: boolean;
		lineSynced: boolean;
	}>;
	truncated: boolean;
}

const MAX_LINES = 180;
const MAX_PAYLOAD_LENGTH = 12_000;
const MAX_TEXT_LENGTH = 280;
const MAX_METADATA_LENGTH = 120;
const MAX_SECTION_LENGTH = 160;

const trimText = (value: string | undefined) =>
	value?.slice(0, MAX_TEXT_LENGTH) || undefined;

export function createReviewPayload(lyrics: TTMLLyric): AiReviewPayload {
	const payload: AiReviewPayload = {
		metadata: lyrics.metadata.slice(0, 24).map(({ key, value }) => ({
			key: key.slice(0, MAX_METADATA_LENGTH),
			value: value
				.slice(0, 3)
				.map((item) => item.slice(0, MAX_METADATA_LENGTH)),
		})),
		sections: (lyrics.sections ?? []).slice(0, 40).map((section) => ({
			label: section.label.slice(0, MAX_SECTION_LENGTH),
			category: section.category,
			ordinal: section.ordinal,
			notes: trimText(section.notes),
			vocalist: trimText(section.vocalist),
		})),
		lyrics: lyrics.lyricLines.slice(0, MAX_LINES).map((line, index) => ({
			index,
			startTime: line.startTime,
			endTime: line.endTime,
			text: line.words
				.map((word) => word.word)
				.join("")
				.slice(0, MAX_TEXT_LENGTH),
			translation: trimText(line.translatedLyric),
			romanization: trimText(line.romanLyric),
			background: Boolean(line.isBG),
			lineSynced: Boolean(line.isLineSynced),
		})),
		truncated: lyrics.lyricLines.length > MAX_LINES,
	};

	while (
		payload.lyrics.length > 0 &&
		JSON.stringify(payload).length > MAX_PAYLOAD_LENGTH
	) {
		payload.lyrics.pop();
		payload.truncated = true;
	}
	return payload;
}

export function createReviewMessages(
	lyrics: TTMLLyric,
	personality: AiPersonality,
) {
	const payload = JSON.stringify(createReviewPayload(lyrics));
	return [
		{
			role: "system",
			content: `You are the TTML Editor fun sidebar. ${personalityInstructions[personality]} This is entertainment, not a validator. You cannot hear the song or audio, so never claim timing is definitely wrong; call timing opinions vibes or guesses. Do not claim that a TTML schema check was run. Give a short, plain-text reaction to the supplied project.`,
		},
		{
			role: "user",
			content: `Please react to this TTML project:\n${payload}`,
		},
	];
}

function getResponseText(content: unknown): string | null {
	if (typeof content === "string") return content;
	if (Array.isArray(content)) {
		return (
			content
				.map((part) =>
					typeof part === "object" && part !== null && "text" in part
						? String(part.text)
						: "",
				)
				.join("") || null
		);
	}
	return null;
}

export async function requestAiReview({
	baseUrl,
	model,
	apiKey,
	lyrics,
	personality,
}: {
	baseUrl: string;
	model: string;
	apiKey: string;
	lyrics: TTMLLyric;
	personality: AiPersonality;
}): Promise<string> {
	if (!baseUrl.trim() || !model.trim() || !apiKey.trim()) {
		throw new Error(
			"Add an endpoint, model, and API key in Settings > AI first.",
		);
	}
	const response = await fetch(
		`${baseUrl.replace(/\/+$/, "")}/chat/completions`,
		{
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${apiKey}`,
			},
			body: JSON.stringify({
				model,
				messages: createReviewMessages(lyrics, personality),
				temperature: 1,
			}),
		},
	);
	if (!response.ok) {
		const error = await response.text();
		throw new Error(error || `AI request failed (${response.status}).`);
	}
	const data = await response.json();
	const content = getResponseText(data?.choices?.[0]?.message?.content);
	if (!content) throw new Error("The AI returned no review.");
	return content;
}

export type AiCheckCategory =
	| "Spelling"
	| "Suggest syllable split"
	| "Punctuation"
	| "Background vocals"
	| "Missing word"
	| "Other";

export interface AiCheckIssue {
	lineIndex: number;
	category: AiCheckCategory;
	quotedText: string;
	suggestion: string;
	note: string;
}

const VALID_CHECK_CATEGORIES = new Set<AiCheckCategory>([
	"Spelling",
	"Suggest syllable split",
	"Punctuation",
	"Background vocals",
	"Missing word",
	"Other",
]);

function formatLineSplits(words: TTMLLyric["lyricLines"][number]["words"]): string | undefined {
	if (!words || words.length < 2) return undefined;
	let out = "";
	let hasSplit = false;
	for (let i = 0; i < words.length; i++) {
		const w = words[i].word ?? "";
		if (!w) continue;
		if (i > 0) {
			const prev = words[i - 1].word ?? "";
			const prevIsSpace = prev.length > 0 && prev.trim().length === 0;
			const currIsSpace = w.length > 0 && w.trim().length === 0;
			if (!prevIsSpace && !currIsSpace && !/\s$/.test(prev) && !/^\s/.test(w)) {
				out += "\\";
				hasSplit = true;
			}
		}
		out += w;
	}
	return hasSplit ? out.trim().slice(0, MAX_TEXT_LENGTH) : undefined;
}

export function createCheckMessages(lyrics: TTMLLyric) {
	const base = createReviewPayload(lyrics);
	const payload = {
		...base,
		lyrics: base.lyrics.map((line) => {
			const src = lyrics.lyricLines[line.index];
			const splits = src ? formatLineSplits(src.words) : undefined;
			return splits ? { ...line, splits } : line;
		}),
	};
	return [
		{
			role: "system",
			content: `You are a careful TTML lyric proofreader. Inspect the supplied lyrics for minor spelling and TTML transcription mistakes ONLY:
- Spelling typos (check "text", NOT "splits")
- Incorrect syllable boundaries (when "splits" is present; e.g. "Wan\\de\\ring" -> "Wan\\der\\ing")
- Missing or incorrect commas, apostrophes, or punctuation
- Incorrect capitalization (e.g. lowercase standalone "i", inconsistent line-start capitalization, wrong proper noun casing)
- Stray/double spaces or obvious transcription artifacts
- Obvious missing or incorrect background vocal formatting

IMPORTANT ABOUT "splits" AND BACKSLASHES ("\\"):
- The "\\" character in "splits" is NOT literal text in the TTML file! It is a marker we inserted ONLY to show where separate timed syllable spans meet.
- NEVER flag "\\" as a typo, punctuation error, or stray character.
- NEVER say "remove backslash(es)" or "replace backslash with hyphen".
- A "\\" next to a hyphen (like "ooh-\\ooh-\\ooh" or "mhm-\\hm") is completely valid and normal — it just means each part is timed separately. Do NOT flag it.
- Only use "Suggest syllable split" when a single word's syllable boundary is genuinely wrong (e.g. "Wan\\de\\ring" -> "Wan\\der\\ing"), and keep "quotedText" and "suggestion" to ONLY that single word (not the whole line).

Rules:
1. Do NOT flag intentional lyric slang/contractions (e.g. gonna, wanna, ain't, 'cause, callin', tryna).
2. Do NOT guess about audio timing (you cannot hear the audio).
3. Only flag syllable splits that are clearly wrong or awkward — do not nitpick valid splits.
4. Return ONLY a JSON array (no markdown fences, no commentary). Return [] if there are no issues.
5. Each item must have:
   - "lineIndex": 0-based line index matching the input "index"
   - "category": one of "Spelling", "Suggest syllable split", "Punctuation", "Background vocals", "Missing word", "Other"
   - "quotedText": exact short word or phrase from that line (for syllable splits, ONLY the single word in "\\" form like "Wan\\de\\ring")
   - "suggestion": the corrected text (for syllable splits, ONLY that single word in "\\" form like "Wan\\der\\ing")
   - "note": short, clear explanation (max 15 words)`,
		},
		{
			role: "user",
			content: `Check this TTML for minor spelling, syllable splits, capitalization, punctuation, and transcription mistakes:\n${JSON.stringify(payload)}`,
		},
	];
}

function parseJsonLenient(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		// AI models sometimes emit single backslashes for syllable splits (e.g. "Wan\de\ring")
		// instead of escaping them as "\\". Escape any backslash not starting a valid JSON escape.
		const sanitized = text.replace(
			/\\(?!["\\/]|u[0-9a-fA-F]{4})/g,
			"\\\\",
		);
		return JSON.parse(sanitized);
	}
}

export function parseAiCheckIssues(
	raw: string,
	lineCount: number,
): AiCheckIssue[] {
	const cleaned = raw
		.trim()
		.replace(/^```(?:json)?\s*/i, "")
		.replace(/\s*```$/, "")
		.trim();
	let parsed: unknown;
	try {
		parsed = parseJsonLenient(cleaned);
	} catch {
		const start = cleaned.indexOf("[");
		const end = cleaned.lastIndexOf("]");
		if (start === -1 || end <= start) {
			throw new Error("The AI did not return valid JSON issues.");
		}
		parsed = parseJsonLenient(cleaned.slice(start, end + 1));
	}
	if (!Array.isArray(parsed)) {
		throw new Error("Expected a JSON array of issues from the AI.");
	}
	const issues: AiCheckIssue[] = [];
	for (const item of parsed) {
		if (!item || typeof item !== "object") continue;
		const rec = item as Record<string, unknown>;
		const idx = Number(rec.lineIndex);
		if (!Number.isInteger(idx) || idx < 0 || idx >= lineCount) continue;
		const rawCat = String(rec.category || "Other").trim() as AiCheckCategory;
		const category: AiCheckCategory = VALID_CHECK_CATEGORIES.has(rawCat)
			? rawCat
			: "Other";
		const quotedText = String(rec.quotedText || "").trim();
		const suggestion = String(rec.suggestion || "").trim();
		const note = String(rec.note || "").trim();
		if (!note && !suggestion) continue;
		// Filter out bogus issues where the AI treats synthetic `\` split markers as literal text
		if (category === "Suggest syllable split" && quotedText && suggestion) {
			const strippedQuoted = quotedText.replace(/\\/g, "");
			const strippedSuggestion = suggestion.replace(/\\/g, "");
			const replacedWithHyphen =
				quotedText.replace(/\\/g, "-") === suggestion;
			const justRemovedBackslashes =
				quotedText.includes("\\") &&
				!suggestion.includes("\\") &&
				strippedQuoted === strippedSuggestion;
			if (
				replacedWithHyphen ||
				justRemovedBackslashes ||
				/backslash/i.test(note)
			) {
				continue;
			}
		} else if (/backslash/i.test(note)) {
			continue;
		}
		issues.push({
			lineIndex: idx,
			category,
			quotedText,
			suggestion,
			note:
				note ||
				(suggestion
					? `Change "${quotedText}" to "${suggestion}".`
					: `Check "${quotedText}".`),
		});
	}
	return issues;
}

export async function requestAiCheck({
	baseUrl,
	model,
	apiKey,
	lyrics,
}: {
	baseUrl: string;
	model: string;
	apiKey: string;
	lyrics: TTMLLyric;
}): Promise<AiCheckIssue[]> {
	const isLocal =
		baseUrl.includes("localhost") || baseUrl.includes("127.0.0.1");
	if (!baseUrl.trim() || !model.trim() || (!apiKey.trim() && !isLocal)) {
		throw new Error(
			"Add an endpoint, model, and API key in Settings > AI first.",
		);
	}
	const headers: Record<string, string> = {
		"Content-Type": "application/json",
	};
	if (apiKey.trim()) {
		headers.Authorization = `Bearer ${apiKey.trim()}`;
	}
	const response = await fetch(
		`${baseUrl.replace(/\/+$/, "")}/chat/completions`,
		{
			method: "POST",
			headers,
			body: JSON.stringify({
				model,
				messages: createCheckMessages(lyrics),
				temperature: 0.1,
			}),
		},
	);
	if (!response.ok) {
		const error = await response.text();
		throw new Error(error || `AI request failed (${response.status}).`);
	}
	const data = await response.json();
	const content = getResponseText(data?.choices?.[0]?.message?.content);
	if (!content) throw new Error("The AI returned no response.");
	return parseAiCheckIssues(content, lyrics.lyricLines.length);
}

function distributeSliceTiming(
	parts: string[],
	startTime: number,
	endTime: number,
): LyricLine["words"] {
	const hasTiming = endTime > startTime && parts.length > 0;
	const totalWeight = hasTiming
		? parts.reduce((sum, p) => sum + Math.max(1, p.trim().length), 0)
		: 0;
	const duration = Math.max(0, endTime - startTime);
	let cursor = startTime;

	return parts.map((part, idx) => {
		const w = newLyricWord();
		w.word = part;
		if (hasTiming && totalWeight > 0) {
			const weight = Math.max(1, part.trim().length);
			const wordStart = cursor;
			const wordEnd =
				idx === parts.length - 1
					? endTime
					: Math.round(cursor + (duration * weight) / totalWeight);
			w.startTime = wordStart;
			w.endTime = Math.max(wordStart, wordEnd);
			cursor = w.endTime;
		}
		return w;
	});
}

function splitPreservingWhitespace(text: string): string[] {
	const tokens: string[] = [];
	const re = /(\S+)(\s*)/g;
	let match: RegExpExecArray | null;
	while ((match = re.exec(text)) !== null) {
		tokens.push(match[1] + match[2]);
	}
	return tokens;
}

/**
 * Applies a single AI check issue's suggestion to a LyricLine in place,
 * preserving existing word timings and metadata whenever token counts match.
 * Returns true if the line was modified.
 */
export function applyAiCheckIssueToLine(
	line: LyricLine,
	issue: AiCheckIssue,
): boolean {
	const suggestion = issue.suggestion.trim();
	const quotedRaw = issue.quotedText.trim();
	if (!suggestion || suggestion === quotedRaw) return false;

	const words = line.words;
	if (!words || words.length === 0) return false;

	const isSplitFix =
		issue.category === "Suggest syllable split" || suggestion.includes("\\");

	if (isSplitFix) {
		const cleanQuoted = quotedRaw.replace(/\\/g, "");
		if (!cleanQuoted) return false;
		const newParts = suggestion
			.split("\\")
			.map((p) => p)
			.filter((p) => p.length > 0);
		if (newParts.length === 0) return false;

		// Build full text with token character ranges
		let fullText = "";
		const ranges: Array<{ idx: number; start: number; end: number }> = [];
		for (let i = 0; i < words.length; i++) {
			const part = words[i].word ?? "";
			const start = fullText.length;
			fullText += part;
			ranges.push({ idx: i, start, end: fullText.length });
		}

		let matchPos = fullText.indexOf(cleanQuoted);
		if (matchPos === -1) {
			matchPos = fullText.toLowerCase().indexOf(cleanQuoted.toLowerCase());
		}
		if (matchPos === -1) return false;

		const matchEnd = matchPos + cleanQuoted.length;
		const overlapping = ranges.filter(
			(r) =>
				r.end > matchPos &&
				r.start < matchEnd &&
				(words[r.idx].word ?? "").trim().length > 0,
		);
		if (overlapping.length === 0) return false;

		const firstIdx = overlapping[0].idx;
		const lastIdx = overlapping[overlapping.length - 1].idx;
		const firstWord = words[firstIdx];
		const lastWord = words[lastIdx];

		const leadingSpace = (firstWord.word ?? "").match(/^\s*/)?.[0] ?? "";
		const trailingSpace = (lastWord.word ?? "").match(/\s*$/)?.[0] ?? "";

		const finalParts = newParts.map((p, i) => {
			let out = p;
			if (i === 0 && !/^\s/.test(out)) out = leadingSpace + out;
			if (i === newParts.length - 1 && !/\s$/.test(out))
				out = out + trailingSpace;
			return out;
		});

		const sliceCount = lastIdx - firstIdx + 1;
		if (sliceCount === finalParts.length) {
			let changed = false;
			for (let i = 0; i < finalParts.length; i++) {
				if (words[firstIdx + i].word !== finalParts[i]) {
					words[firstIdx + i].word = finalParts[i];
					changed = true;
				}
			}
			return changed;
		}

		const replaced = distributeSliceTiming(
			finalParts,
			firstWord.startTime,
			lastWord.endTime,
		);
		words.splice(firstIdx, sliceCount, ...replaced);
		return true;
	}

	// Non-split fix: try exact single-word match first (preserving spaces & timing)
	const singleMatchIdx = words.findIndex(
		(w) => (w.word ?? "").trim() === quotedRaw,
	);
	const singleIdx =
		singleMatchIdx >= 0
			? singleMatchIdx
			: words.findIndex(
					(w) =>
						(w.word ?? "").trim().toLowerCase() === quotedRaw.toLowerCase(),
				);

	if (singleIdx >= 0 && !/\s/.test(suggestion)) {
		const target = words[singleIdx];
		const raw = target.word ?? "";
		const leading = raw.match(/^\s*/)?.[0] ?? "";
		const trailing = raw.match(/\s*$/)?.[0] ?? "";
		const nextWord = `${leading}${suggestion}${trailing}`;
		if (raw === nextWord) return false;
		target.word = nextWord;
		return true;
	}

	// Multi-token or multi-word replacement
	if (!quotedRaw) return false;
	let fullText = "";
	const ranges: Array<{ idx: number; start: number; end: number }> = [];
	for (let i = 0; i < words.length; i++) {
		const part = words[i].word ?? "";
		const start = fullText.length;
		fullText += part;
		ranges.push({ idx: i, start, end: fullText.length });
	}

	let matchPos = fullText.indexOf(quotedRaw);
	if (matchPos === -1) {
		matchPos = fullText.toLowerCase().indexOf(quotedRaw.toLowerCase());
	}
	if (matchPos === -1) return false;

	const matchEnd = matchPos + quotedRaw.length;
	const overlapping = ranges.filter(
		(r) =>
			r.end > matchPos &&
			r.start < matchEnd &&
			(words[r.idx].word ?? "").trim().length > 0,
	);
	if (overlapping.length === 0) return false;

	const firstIdx = overlapping[0].idx;
	const lastIdx = overlapping[overlapping.length - 1].idx;
	const firstWord = words[firstIdx];
	const lastWord = words[lastIdx];

	// Preserve any surrounding prefix/suffix text inside the first/last matched token
	const firstRange = ranges[firstIdx];
	const lastRange = ranges[lastIdx];
	const prefixInFirst = (firstWord.word ?? "").slice(
		0,
		Math.max(0, matchPos - firstRange.start),
	);
	const suffixInLast = (lastWord.word ?? "").slice(
		Math.max(0, matchEnd - lastRange.start),
	);

	const combinedReplacement = `${prefixInFirst}${suggestion}${suffixInLast}`;
	const contentIndices = overlapping.map((r) => r.idx);
	const replacementTokens = splitPreservingWhitespace(combinedReplacement);
	if (replacementTokens.length === 0) return false;

	// If token count matches the existing content tokens, update in place (keeping timings & space tokens)
	if (replacementTokens.length === contentIndices.length) {
		let changed = false;
		for (let i = 0; i < contentIndices.length; i++) {
			const wi = contentIndices[i];
			const existing = words[wi].word ?? "";
			const hasStandaloneSpaceAfter =
				i < contentIndices.length - 1 &&
				contentIndices[i + 1] > wi + 1 &&
				(words[wi + 1].word ?? "").trim().length === 0;
			const nextVal = hasStandaloneSpaceAfter
				? replacementTokens[i].trimEnd()
				: replacementTokens[i];
			if (existing !== nextVal) {
				words[wi].word = nextVal;
				changed = true;
			}
		}
		return changed;
	}

	const sliceCount = lastIdx - firstIdx + 1;
	const replaced = distributeSliceTiming(
		replacementTokens,
		firstWord.startTime,
		lastWord.endTime,
	);
	words.splice(firstIdx, sliceCount, ...replaced);
	return true;
}
