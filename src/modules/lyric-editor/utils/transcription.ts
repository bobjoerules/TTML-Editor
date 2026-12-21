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

export function applyTranscriptionTextToLines(
	existingLines: LyricLine[],
	text: string,
	delimiter: TranscriptionDelimiter = "|",
): LyricLine[] {
	const rawLines = text.split(/\r?\n/);
	return rawLines.map((rawLine, index) => {
		const { isBG, words: parsedWords } = parseTranscriptionLine(
			rawLine,
			delimiter,
		);
		const existing = existingLines[index];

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
	});
}
