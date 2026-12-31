import { describe, expect, it } from "vitest";
import { newLyricLine, newLyricWord, type TTMLLyric } from "$/types/ttml";
import {
	applyAiCheckIssueToLine,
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

	it("filters out bogus issues complaining about synthetic backslash markers", () => {
		const raw = JSON.stringify([
			{
				lineIndex: 0,
				category: "Suggest syllable split",
				quotedText: "e\\nough",
				suggestion: "e-nough",
				note: "Use standard hyphenation instead of backslash for 'enough'.",
			},
			{
				lineIndex: 0,
				category: "Suggest syllable split",
				quotedText: "ooh-\\ooh",
				suggestion: "ooh-ooh",
				note: "Remove incorrect backslash.",
			},
			{
				lineIndex: 0,
				category: "Suggest syllable split",
				quotedText: "Wan\\de\\ring",
				suggestion: "Wan\\der\\ing",
				note: "Incorrect syllable boundary split for 'wandering'.",
			},
		]);
		const issues = parseAiCheckIssues(raw, 1);
		expect(issues).toEqual([
			{
				lineIndex: 0,
				category: "Suggest syllable split",
				quotedText: "Wan\\de\\ring",
				suggestion: "Wan\\der\\ing",
				note: "Incorrect syllable boundary split for 'wandering'.",
			},
		]);
	});

	it("applies spelling fixes in place while preserving word timing and spaces", () => {
		const line = newLyricLine();
		const w1 = { ...newLyricWord(), word: "helo ", startTime: 1000, endTime: 1400 };
		const w2 = { ...newLyricWord(), word: "world", startTime: 1400, endTime: 2000 };
		line.words = [w1, w2];

		const changed = applyAiCheckIssueToLine(line, {
			lineIndex: 0,
			category: "Spelling",
			quotedText: "helo",
			suggestion: "hello",
			note: "Typo",
		});

		expect(changed).toBe(true);
		expect(line.words.map((w) => w.word)).toEqual(["hello ", "world"]);
		expect(line.words[0].startTime).toBe(1000);
		expect(line.words[0].endTime).toBe(1400);
		expect(line.words[1].startTime).toBe(1400);
	});

	it("applies syllable split fixes preserving timings when span count matches", () => {
		const line = newLyricLine();
		line.words = [
			{ ...newLyricWord(), word: "Wan", startTime: 100, endTime: 250 },
			{ ...newLyricWord(), word: "de", startTime: 250, endTime: 400 },
			{ ...newLyricWord(), word: "ring ", startTime: 400, endTime: 650 },
			{ ...newLyricWord(), word: "home", startTime: 650, endTime: 900 },
		];

		const changed = applyAiCheckIssueToLine(line, {
			lineIndex: 0,
			category: "Suggest syllable split",
			quotedText: "Wan\\de\\ring",
			suggestion: "Wan\\der\\ing",
			note: "Better split",
		});

		expect(changed).toBe(true);
		expect(line.words.map((w) => w.word)).toEqual([
			"Wan",
			"der",
			"ing ",
			"home",
		]);
		expect(line.words.slice(0, 3).map((w) => [w.startTime, w.endTime])).toEqual([
			[100, 250],
			[250, 400],
			[400, 650],
		]);
	});

	it("parses JSON issues containing unescaped backslashes from syllable splits", () => {
		const raw =
			'[{"lineIndex":0,"category":"Suggest syllable split","quotedText":"Wan\\de\\ring","suggestion":"Wan\\der\\ing","note":"Fix split"}]';
		const issues = parseAiCheckIssues(raw, 1);
		expect(issues).toEqual([
			{
				lineIndex: 0,
				category: "Suggest syllable split",
				quotedText: "Wan\\de\\ring",
				suggestion: "Wan\\der\\ing",
				note: "Fix split",
			},
		]);
	});
});
