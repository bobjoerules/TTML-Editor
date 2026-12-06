import { describe, expect, it } from "vitest";
import { newLyricWord } from "$/types/ttml";
import type { SegmentationConfig } from "../types";
import { segmentWord } from "./segmentation";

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
});
