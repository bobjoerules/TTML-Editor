import { describe, expect, it } from "vitest";
import { newLyricWord } from "$/types/ttml";
import type { SegmentationConfig } from "../types";
import { segmentLyricLines, segmentWord } from "./segmentation";

const baseConfig: SegmentationConfig = {
	engine: "none",
	splitCJK: false,
	punctuationMode: "merge",
	punctuationWeight: 0.2,
	ignoreList: new Set(),
	customRules: new Map(),
	learnedRules: new Map(),
};

describe("segmentWord quote & comma handling", () => {
	it('keeps closing " attached after a comma instead of splitting it into its own token', () => {
		const word = {
			...newLyricWord(),
			word: 'hello," ',
			startTime: 0,
			endTime: 1000,
		};
		const result = segmentWord(word, { ...baseConfig, engine: "english" });
		expect(result.map((w) => w.word)).toEqual(['hello," ']);
	});

	it('keeps closing " attached after comma across multi-word text even without prior open quote', () => {
		const word = {
			...newLyricWord(),
			word: 'world," next',
			startTime: 0,
			endTime: 1000,
		};
		const result = segmentWord(word, { ...baseConfig, engine: "english" });
		expect(result.map((w) => w.word)).toEqual(['world," ', 'next']);
	});

	it('keeps closing " attached after comma when the word is in ignoreList or customRules', () => {
		const word = {
			...newLyricWord(),
			word: 'hello," next',
			startTime: 0,
			endTime: 1000,
		};
		const ignoredResult = segmentWord(word, {
			...baseConfig,
			engine: "english",
			ignoreList: new Set(["hello"]),
		});
		expect(ignoredResult.map((w) => w.word)).toEqual(['hello," ', "next"]);

		const customResult = segmentWord(word, {
			...baseConfig,
			engine: "english",
			customRules: new Map([["hello", ["hel", "lo"]]]),
		});
		expect(customResult.map((w) => w.word)).toEqual(["hel", 'lo," ', "next"]);
	});

	it('recombines a standalone closing " after a comma word during segmentLyricLines', () => {
		const line = {
			id: "l1",
			startTime: 0,
			endTime: 1000,
			isBG: false,
			isDuet: false,
			ignoreSync: false,
			translatedLyric: "",
			romanLyric: "",
			words: [
				{ ...newLyricWord(), word: "hello,", startTime: 0, endTime: 500 },
				{ ...newLyricWord(), word: '" ', startTime: 500, endTime: 600 },
				{ ...newLyricWord(), word: "next", startTime: 600, endTime: 1000 },
			],
		};
		const result = segmentLyricLines([line], {
			...baseConfig,
			engine: "english",
		});
		expect(result[0].words.map((w) => w.word)).toEqual(['hello," ', "next"]);
	});
});
