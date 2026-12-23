import { type LyricLine, newLyricLine, newLyricWord } from "$/types/ttml";

export type TranscriptionDelimiter = "|" | "/";

export function linesToTranscriptionText(
	lines: LyricLine[],
	delimiter: TranscriptionDelimiter = "|",
): string {
	return lines
		.map((line) => {
			let text = "";
			for (let i = 0; i < line.words.length; i++) {
				const word = line.words[i]?.word ?? "";
				if (!word) continue;
				if (i > 0) {
					const prev = line.words[i - 1]?.word ?? "";
					if (prev && !/\s$/.test(prev) && !/^\s/.test(word)) {
						text += delimiter;
					}
				}
				text += word;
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

function buildUpdatedLine(
	existing: LyricLine | undefined,
	isBG: boolean,
	parsedWords: string[],
): LyricLine {
	if (!existing) {
		const created = newLyricLine();
		created.isBG = isBG;
		created.words = parsedWords.map((w) => {
			const lw = newLyricWord();
			lw.word = w;
			return lw;
		});
		return created;
	}

	const sameWords =
		existing.words.length === parsedWords.length &&
		existing.words.every((w, wi) => w.word === parsedWords[wi]);

	if (sameWords) {
		if (existing.isBG === isBG) return existing;
		return { ...existing, isBG };
	}

	const hasLineTiming =
		existing.endTime > existing.startTime && parsedWords.length > 0;
	const totalWeight = hasLineTiming
		? parsedWords.reduce((sum, w) => sum + Math.max(1, w.trim().length), 0)
		: 0;
	let cursor = existing.startTime;
	const duration = Math.max(0, existing.endTime - existing.startTime);

	const nextWords = parsedWords.map((w, wi) => {
		const lw = newLyricWord();
		lw.word = w;
		if (hasLineTiming && totalWeight > 0) {
			const weight = Math.max(1, w.trim().length);
			const startTime = cursor;
			const endTime =
				wi === parsedWords.length - 1
					? existing.endTime
					: Math.round(cursor + (duration * weight) / totalWeight);
			lw.startTime = startTime;
			lw.endTime = Math.max(startTime, endTime);
			cursor = lw.endTime;
		}
		return lw;
	});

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
		buildUpdatedLine(matchedExistingByParsed[index], p.isBG, p.words),
	);
}
