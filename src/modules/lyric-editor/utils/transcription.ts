import { type LyricLine, newLyricLine, newLyricWord } from "$/types/ttml";

export type TranscriptionDelimiter = "|" | "/";

export function linesToTranscriptionText(
	lines: LyricLine[],
	delimiter: TranscriptionDelimiter = "|",
): string {
	return lines
		.map((line) => {
			let text = "";
			let lastNonEmpty = "";
			for (let i = 0; i < line.words.length; i++) {
				const word = line.words[i]?.word ?? "";
				if (!word) continue;
				if (lastNonEmpty && !/\s$/.test(lastNonEmpty) && !/^\s/.test(word)) {
					text += delimiter;
				}
				text += word;
				lastNonEmpty = word;
			}
			const trimmed = text.trimEnd();
			return line.isBG ? `[bg] ${trimmed}`.trimEnd() : trimmed;
		})
		.join("\n");
}

export function parseTranscriptionLine(
	rawLine: string,
	delimiter: TranscriptionDelimiter = "|",
): { isBG: boolean; words: string[] } {
	let content = rawLine.trim();
	let isBG = false;

	const bgMatch = content.match(/^\[bg\]\s*(.*)$/i);
	if (bgMatch) {
		isBG = true;
		content = bgMatch[1].trim();
	}

	if (!content) {
		return { isBG, words: [] };
	}

	const words: string[] = [];
	const tokenRegex = /(\S+)(\s*)/g;
	let match: RegExpExecArray | null;

	while ((match = tokenRegex.exec(content)) !== null) {
		const chunk = match[1];
		const trailingSpace = match[2].length > 0 ? " " : "";
		const parts = chunk.split(delimiter).filter((p) => p.length > 0);
		if (parts.length === 0) continue;

		for (let i = 0; i < parts.length; i++) {
			const isLast = i === parts.length - 1;
			words.push(isLast ? `${parts[i]}${trailingSpace}` : parts[i]);
		}
	}

	return { isBG, words };
}

function normalizeLineText(words: string[]): string {
	return words
		.join("")
		.replace(/\s+/g, " ")
		.trim()
		.toLowerCase();
}

function computeLcsAnchors(
	existingNorms: string[],
	parsedNorms: string[],
): Array<[number, number]> {
	const m = existingNorms.length;
	const n = parsedNorms.length;
	if (m === 0 || n === 0) return [];

	// Space-efficient DP table for typical lyric line counts (< ~500 lines)
	const dp: Uint16Array[] = Array.from(
		{ length: m + 1 },
		() => new Uint16Array(n + 1),
	);

	for (let i = m - 1; i >= 0; i--) {
		for (let j = n - 1; j >= 0; j--) {
			if (existingNorms[i] === parsedNorms[j] && existingNorms[i] !== "") {
				dp[i][j] = dp[i + 1][j + 1] + 1;
			} else {
				dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
			}
		}
	}

	const anchors: Array<[number, number]> = [];
	let i = 0;
	let j = 0;
	while (i < m && j < n) {
		if (existingNorms[i] === parsedNorms[j] && existingNorms[i] !== "") {
			anchors.push([i, j]);
			i++;
			j++;
		} else if (dp[i + 1][j] >= dp[i][j + 1]) {
			i++;
		} else {
			j++;
		}
	}
	return anchors;
}

function hasTrailingWhitespaceAfterWord(
	words: LyricLine["words"],
	wordIndex: number,
): boolean {
	const current = words[wordIndex]?.word ?? "";
	if (/\s$/.test(current)) return true;
	for (let i = wordIndex + 1; i < words.length; i++) {
		const next = words[i]?.word ?? "";
		if (!next) continue;
		return /^\s/.test(next);
	}
	return false;
}

function redistributeWordsInRange(
	words: string[],
	startTime: number,
	endTime: number,
): LyricLine["words"] {
	const hasTiming = endTime > startTime && words.length > 0;
	const totalWeight = hasTiming
		? words.reduce((sum, w) => sum + Math.max(1, w.trim().length), 0)
		: 0;
	const duration = Math.max(0, endTime - startTime);
	let cursor = startTime;

	return words.map((w, wi) => {
		const lw = newLyricWord();
		lw.word = w;
		if (hasTiming && totalWeight > 0) {
			const weight = Math.max(1, w.trim().length);
			const wordStart = cursor;
			const wordEnd =
				wi === words.length - 1
					? endTime
					: Math.round(cursor + (duration * weight) / totalWeight);
			lw.startTime = wordStart;
			lw.endTime = Math.max(wordStart, wordEnd);
			cursor = lw.endTime;
		}
		return lw;
	});
}

export interface ApplyTranscriptionOptions {
	/**
	 * When true, emit standalone space tokens (`" "`) between words instead of
	 * trailing spaces on words (matching `autoSplitTrailingSpaceOnInput`).
	 */
	splitTrailingSpaces?: boolean;
}

function getNextStandaloneSpaceToken(
	words: LyricLine["words"],
	wordIndex: number,
): LyricLine["words"][number] | undefined {
	const next = words[wordIndex + 1];
	if (next && next.word.length > 0 && next.word.trim().length === 0) {
		return next;
	}
	return undefined;
}

function appendWordWithOptionalSpace(
	target: LyricLine["words"],
	wordObj: LyricLine["words"][number],
	parsedWord: string,
	useStandaloneSpaces: boolean,
	existingSpaceToken?: LyricLine["words"][number],
) {
	if (useStandaloneSpaces && /\s$/.test(parsedWord)) {
		const trimmed = parsedWord.trimEnd();
		target.push(wordObj.word === trimmed ? wordObj : { ...wordObj, word: trimmed });
		if (existingSpaceToken) {
			target.push(existingSpaceToken);
		} else {
			const space = newLyricWord();
			space.word = parsedWord.slice(trimmed.length) || " ";
			target.push(space);
		}
		return;
	}

	target.push(
		wordObj.word === parsedWord ? wordObj : { ...wordObj, word: parsedWord },
	);
}

function buildUpdatedLine(
	existing: LyricLine | undefined,
	isBG: boolean,
	parsedWords: string[],
	options?: ApplyTranscriptionOptions,
): LyricLine {
	const lineHasStandaloneSpaces =
		existing?.words.some((w) => w.word.length > 0 && w.word.trim().length === 0) ??
		false;
	const useStandaloneSpaces =
		options?.splitTrailingSpaces ?? lineHasStandaloneSpaces;

	if (!existing) {
		const created = newLyricLine();
		created.isBG = isBG;
		const nextWords: LyricLine["words"] = [];
		for (const w of parsedWords) {
			const lw = newLyricWord();
			lw.word = w;
			appendWordWithOptionalSpace(nextWords, lw, w, useStandaloneSpaces);
		}
		created.words = nextWords;
		return created;
	}

	const sameWords =
		existing.words.length === parsedWords.length &&
		existing.words.every((w, wi) => w.word === parsedWords[wi]);

	if (sameWords) {
		if (existing.isBG === isBG) return existing;
		return { ...existing, isBG };
	}

	// Collect non-whitespace content words so separate space tokens / empty tokens
	// never cause untouched or same-word-count lines to lose their timestamps.
	const existingContentWords: LyricLine["words"] = [];
	const contentIndices: number[] = [];
	for (let i = 0; i < existing.words.length; i++) {
		const w = existing.words[i];
		if (w.word.trim().length > 0) {
			existingContentWords.push(w);
			contentIndices.push(i);
		}
	}

	if (existingContentWords.length === parsedWords.length) {
		const semanticallySame = existingContentWords.every((w, i) => {
			const pw = parsedWords[i];
			return (
				w.word.trim() === pw.trim() &&
				hasTrailingWhitespaceAfterWord(existing.words, contentIndices[i]) ===
					/\s$/.test(pw)
			);
		});

		if (semanticallySame) {
			if (existing.isBG === isBG) return existing;
			return { ...existing, isBG };
		}

		// Same word/syllable count: preserve every existing word's exact timing & metadata.
		const nextWords: LyricLine["words"] = [];
		for (let wi = 0; wi < parsedWords.length; wi++) {
			const oldWord = existingContentWords[wi];
			const pw = parsedWords[wi];
			appendWordWithOptionalSpace(
				nextWords,
				oldWord,
				pw,
				useStandaloneSpaces,
				getNextStandaloneSpaceToken(existing.words, contentIndices[wi]),
			);
		}

		return {
			...existing,
			isBG,
			words: nextWords,
		};
	}

	// Word/syllable count changed: keep exact timestamps for unchanged words via LCS
	// anchors and only redistribute timing inside edited gaps.
	const oldNorms = existingContentWords.map((w) => w.word.trim().toLowerCase());
	const newNorms = parsedWords.map((w) => w.trim().toLowerCase());
	const anchors = computeLcsAnchors(oldNorms, newNorms);

	const nextWords: LyricLine["words"] = [];
	let prevE = -1;
	let prevP = -1;
	const sentinelAnchors: Array<[number, number]> = [
		...anchors,
		[existingContentWords.length, parsedWords.length],
	];

	for (const [anchorE, anchorP] of sentinelAnchors) {
		const eGap = anchorE - prevE - 1;
		const pGap = anchorP - prevP - 1;

		if (pGap > 0) {
			const newSlice = parsedWords.slice(prevP + 1, anchorP);
			if (eGap === pGap) {
				for (let k = 0; k < pGap; k++) {
					const oldWord = existingContentWords[prevE + 1 + k];
					const oldWordIdx = contentIndices[prevE + 1 + k];
					const pw = newSlice[k];
					appendWordWithOptionalSpace(
						nextWords,
						oldWord,
						pw,
						useStandaloneSpaces,
						getNextStandaloneSpaceToken(existing.words, oldWordIdx),
					);
				}
			} else {
				let gapStart = existing.startTime;
				let gapEnd = existing.endTime;

				if (eGap > 0) {
					gapStart = existingContentWords[prevE + 1].startTime;
					gapEnd = existingContentWords[anchorE - 1].endTime;
				} else {
					if (prevE >= 0) {
						gapStart = existingContentWords[prevE].endTime;
					}
					if (anchorE < existingContentWords.length) {
						gapEnd = existingContentWords[anchorE].startTime;
					}
				}

				if (gapEnd < gapStart) {
					gapEnd = gapStart;
				}

				const redistributed = redistributeWordsInRange(
					newSlice,
					gapStart,
					gapEnd,
				);
				for (let k = 0; k < redistributed.length; k++) {
					appendWordWithOptionalSpace(
						nextWords,
						redistributed[k],
						newSlice[k],
						useStandaloneSpaces,
					);
				}
			}
		}

		if (anchorP < parsedWords.length && anchorE < existingContentWords.length) {
			const oldWord = existingContentWords[anchorE];
			const oldWordIdx = contentIndices[anchorE];
			const pw = parsedWords[anchorP];
			appendWordWithOptionalSpace(
				nextWords,
				oldWord,
				pw,
				useStandaloneSpaces,
				getNextStandaloneSpaceToken(existing.words, oldWordIdx),
			);
		}

		prevE = anchorE;
		prevP = anchorP;
	}

	return {
		...existing,
		isBG,
		words: nextWords,
	};
}

export function applyTranscriptionTextToLines(
	existingLines: LyricLine[],
	text: string,
	delimiter: TranscriptionDelimiter = "|",
	options?: ApplyTranscriptionOptions,
): LyricLine[] {
	const rawLines = text.split(/\r?\n/);
	const parsed = rawLines.map((rawLine) =>
		parseTranscriptionLine(rawLine, delimiter),
	);

	const existingNorms = existingLines.map((line) =>
		normalizeLineText(line.words.map((w) => w.word)),
	);
	const parsedNorms = parsed.map((p) => normalizeLineText(p.words));
	const anchors = computeLcsAnchors(existingNorms, parsedNorms);

	const matchedExistingByParsed = new Array<LyricLine | undefined>(
		parsed.length,
	).fill(undefined);

	// Match exact LCS anchors first so deletions/insertions never shift subsequent timings
	let prevE = -1;
	let prevP = -1;
	const sentinelAnchors: Array<[number, number]> = [
		...anchors,
		[existingLines.length, parsed.length],
	];

	for (const [anchorE, anchorP] of sentinelAnchors) {
		if (anchorP < parsed.length && anchorE < existingLines.length) {
			matchedExistingByParsed[anchorP] = existingLines[anchorE];
		}

		// Pair remaining edited lines inside the local gap between anchors
		const eGap = anchorE - prevE - 1;
		const pGap = anchorP - prevP - 1;
		const pairCount = Math.min(eGap, pGap);
		for (let k = 0; k < pairCount; k++) {
			matchedExistingByParsed[prevP + 1 + k] = existingLines[prevE + 1 + k];
		}

		prevE = anchorE;
		prevP = anchorP;
	}

	return parsed.map((p, index) =>
		buildUpdatedLine(matchedExistingByParsed[index], p.isBG, p.words, options),
	);
}
