import { describe, expect, it } from "vitest";
import { newLyricLine, newLyricWord, type TTMLLyric } from "$/types/ttml";
import {
	createCheckMessages,
	createReviewMessages,
	createReviewPayload,
	parseAiCheckIssues,
} from "./logic";

const lyric = (): TTMLLyric => {
	const line = newLyricLine();
	const word = newLyricWord();
	word.word = "hello";
	line.words = [word];
	line.translatedLyric = "ciao";
	return { metadata: [{ key: "title", value: ["Test"] }], lyricLines: [line] };
};

describe("AI fun sidebar payload", () => {
	it("includes lyric text and supported project context", () => {
		const payload = createReviewPayload(lyric());
		expect(payload.metadata).toEqual([{ key: "title", value: ["Test"] }]);
		expect(payload.lyrics[0]).toMatchObject({
			text: "hello",
			translation: "ciao",
		});
	});

	it("uses the selected personality and the no-audio disclaimer", () => {
		const messages = createReviewMessages(lyric(), "roast");
		expect(messages[0].content).toContain("cannot hear the song");
		expect(messages[0].content).toContain("Roast the TTML");
	});

	it("keeps large projects under the request payload budget", () => {
		const large = lyric();
		large.lyricLines = Array.from({ length: 180 }, (_, index) => {
			const line = newLyricLine();
			const word = newLyricWord();
			word.word = `line ${index} ${"x".repeat(500)}`;
			line.words = [word];
			return line;
		});
		const payload = createReviewPayload(large);
		expect(JSON.stringify(payload).length).toBeLessThanOrEqual(12_000);
		expect(payload.truncated).toBe(true);
	});
});

describe("AI transcription checker", () => {
	it("builds proofreading check messages with JSON output instructions", () => {
		const messages = createCheckMessages(lyric());
		expect(messages[0].content).toContain("JSON array");
		expect(messages[0].content).toContain("capitalization");
	});

	it("parses JSON issues even when wrapped in markdown fences and filters invalid line indices", () => {
		const raw = '```json\n[{"lineIndex":0,"category":"Spelling","quotedText":"helo","suggestion":"hello","note":"Typo"},{"lineIndex":99,"category":"Punctuation","quotedText":"x","suggestion":"x,","note":"Missing comma"}]\n```';
		const issues = parseAiCheckIssues(raw, 1);
		expect(issues).toEqual([
			{
				lineIndex: 0,
				category: "Spelling",
				quotedText: "helo",
				suggestion: "hello",
				note: "Typo",
			},
		]);
	});
});
