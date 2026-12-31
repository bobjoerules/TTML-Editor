import { describe, expect, it } from "vitest";
import { newLyricLine, newLyricWord } from "$/types/ttml";
import {
	applyTranscriptionTextToLines,
	linesToTranscriptionText,
	parseTranscriptionLine,
} from "./transcription";

function makeLine(
	words: Array<[string, number?, number?]>,
	opts?: { isBG?: boolean; startTime?: number; endTime?: number },
) {
	const line = newLyricLine();
	line.isBG = opts?.isBG ?? false;
	line.startTime = opts?.startTime ?? 0;
	line.endTime = opts?.endTime ?? 0;
	line.words = words.map(([text, startTime = 0, endTime = 0]) => {
		const w = newLyricWord();
		w.word = text;
		w.startTime = startTime;
		w.endTime = endTime;
		return w;
	});
	return line;
}

describe("transcription utils", () => {
	it("serializes and parses syllable splits with | delimiter", () => {
		const lines = [
			makeLine([["Hel"], ["lo "], ["world"]]),
			makeLine([["ooh "], ["yeah"]], { isBG: true }),
		];

		const text = linesToTranscriptionText(lines, "|");
		expect(text).toBe("Hel|lo world\n[bg] ooh yeah");

		expect(parseTranscriptionLine("Hel|lo world", "|")).toEqual({
			isBG: false,
			words: ["Hel", "lo ", "world"],
		});
		expect(parseTranscriptionLine("[bg] ooh|yeah", "|")).toEqual({
			isBG: true,
			words: ["ooh", "yeah"],
		});
	});

	it("preserves exact word timestamps when a line is unchanged", () => {
		const existing = [
			makeLine(
				[
					["Hel", 1000, 1200],
					["lo ", 1200, 1500],
					["world", 1500, 2000],
				],
				{ startTime: 1000, endTime: 2000 },
			),
		];

		const updated = applyTranscriptionTextToLines(
			existing,
			"Hel|lo world",
			"|",
		);
		expect(updated).toHaveLength(1);
		expect(updated[0].words[0].startTime).toBe(1000);
		expect(updated[0].words[1].endTime).toBe(1500);
		expect(updated[0].words[2].endTime).toBe(2000);
	});

	it("redistributes line timing across edited/re-split words and creates new lines", () => {
		const existing = [
			makeLine([["Hello ", 1000, 1600], ["world", 1600, 2200]], {
				startTime: 1000,
				endTime: 2200,
			}),
		];

		const updated = applyTranscriptionTextToLines(
			existing,
			"Hel|lo world\nSecond line",
			"|",
		);

		expect(updated).toHaveLength(2);
		expect(updated[0].words.map((w) => w.word)).toEqual([
			"Hel",
			"lo ",
			"world",
		]);
		expect(updated[0].words[0].startTime).toBe(1000);
		expect(updated[0].words[2].endTime).toBe(2200);
		expect(updated[1].words.map((w) => w.word)).toEqual(["Second ", "line"]);
	});

	it("preserves subsequent line timestamps when deleting or inserting a line", () => {
		const existing = [
			makeLine([["First ", 1000, 1500], ["line", 1500, 2000]], {
				startTime: 1000,
				endTime: 2000,
			}),
			makeLine([["Deleted ", 2000, 2500], ["line", 2500, 3000]], {
				startTime: 2000,
				endTime: 3000,
			}),
			makeLine([["Third ", 3000, 3500], ["line", 3500, 4000]], {
				startTime: 3000,
				endTime: 4000,
			}),
		];

		const afterDelete = applyTranscriptionTextToLines(
			existing,
			"First line\nThird line",
			"|",
		);

		expect(afterDelete).toHaveLength(2);
		expect(afterDelete[0].startTime).toBe(1000);
		expect(afterDelete[1].startTime).toBe(3000);
		expect(afterDelete[1].endTime).toBe(4000);
		expect(afterDelete[1].words[0].startTime).toBe(3000);
	});

	it("shows splits even when empty tokens appear between syllables", () => {
		const lines = [makeLine([["fal"], [""], ["ling "], ["when"]])];
		expect(linesToTranscriptionText(lines, "|")).toBe("fal|ling when");
	});

	it("preserves exact per-word timings and ids when replacing with same word count", () => {
		const existing = [
			makeLine(
				[
					["fal", 1000, 1200],
					["ling ", 1200, 1650],
					["when ", 1650, 1800],
					["I ", 1800, 1900],
					["nee", 1900, 2200],
					["ded ", 2200, 2600],
					["you", 2600, 3100],
				],
				{ startTime: 1000, endTime: 3100 },
			),
		];
		const originalIds = existing[0].words.map((w) => w.id);

		const updated = applyTranscriptionTextToLines(
			existing,
			"fall|ing when I want|ed you,",
			"|",
		);

		expect(updated[0].words.map((w) => w.word)).toEqual([
			"fall",
			"ing ",
			"when ",
			"I ",
			"want",
			"ed ",
			"you,",
		]);
		expect(updated[0].words.map((w) => [w.startTime, w.endTime])).toEqual([
			[1000, 1200],
			[1200, 1650],
			[1650, 1800],
			[1800, 1900],
			[1900, 2200],
			[2200, 2600],
			[2600, 3100],
		]);
		expect(updated[0].words.map((w) => w.id)).toEqual(originalIds);
	});

	it("preserves timings when line has standalone space tokens or leading spaces", () => {
		const withSpaceToken = [
			makeLine(
				[
					["fal", 1000, 1200],
					["ling", 1200, 1500],
					[" ", 0, 0],
					["when", 1500, 2000],
				],
				{ startTime: 1000, endTime: 2000 },
			),
		];
		const roundTripped = applyTranscriptionTextToLines(
			withSpaceToken,
			linesToTranscriptionText(withSpaceToken, "|"),
			"|",
		);
		expect(roundTripped[0]).toBe(withSpaceToken[0]);

		const withLeadingSpace = [
			makeLine(
				[
					["fal", 1000, 1200],
					["ling", 1200, 1500],
					[" when", 1500, 2000],
				],
				{ startTime: 1000, endTime: 2000 },
			),
		];
		const roundTrippedLeading = applyTranscriptionTextToLines(
			withLeadingSpace,
			linesToTranscriptionText(withLeadingSpace, "|"),
			"|",
		);
		expect(roundTrippedLeading[0]).toBe(withLeadingSpace[0]);
	});

	it("preserves unchanged word timings when splitting one word inside a line", () => {
		const existing = [
			makeLine(
				[
					["Hello ", 1000, 1600],
					["my ", 1600, 1900],
					["world", 1900, 2500],
				],
				{ startTime: 1000, endTime: 2500 },
			),
		];

		const updated = applyTranscriptionTextToLines(
			existing,
			"Hel|lo my world",
			"|",
		);

		expect(updated[0].words.map((w) => w.word)).toEqual([
			"Hel",
			"lo ",
			"my ",
			"world",
		]);
		expect(updated[0].words[0].startTime).toBe(1000);
		expect(updated[0].words[1].endTime).toBe(1600);
		expect(updated[0].words[2].startTime).toBe(1600);
		expect(updated[0].words[2].endTime).toBe(1900);
		expect(updated[0].words[3].startTime).toBe(1900);
		expect(updated[0].words[3].endTime).toBe(2500);
	});

	it("emits consistent standalone space tokens when splitTrailingSpaces is enabled", () => {
		const existing = [
			makeLine(
				[
					["When ", 1000, 1200],
					["I ", 1200, 1300],
					["need", 1300, 1600],
				],
				{ startTime: 1000, endTime: 1600 },
			),
		];

		const updated = applyTranscriptionTextToLines(
			existing,
			"-en I need",
			"|",
			{ splitTrailingSpaces: true },
		);

		expect(updated[0].words.map((w) => w.word)).toEqual([
			"-en",
			" ",
			"I",
			" ",
			"need",
		]);
		expect(updated[0].words[0].startTime).toBe(1000);
		expect(updated[0].words[0].endTime).toBe(1200);
		expect(updated[0].words[2].startTime).toBe(1200);
		expect(updated[0].words[2].endTime).toBe(1300);
		expect(updated[0].words[4].startTime).toBe(1300);
		expect(updated[0].words[4].endTime).toBe(1600);
	});
});
