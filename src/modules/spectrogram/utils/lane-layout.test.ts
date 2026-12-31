import { describe, expect, it } from "vitest";
import { computeSpectrogramLaneLayout } from "./lane-layout";

describe("computeSpectrogramLaneLayout", () => {
	it("gives non-overlapping lines full lane height (laneCount = 1)", () => {
		const map = computeSpectrogramLaneLayout([
			{ id: "m1", startTime: 0, endTime: 1000, isBG: false },
			{ id: "m2", startTime: 1000, endTime: 2000, isBG: false },
			{ id: "b1", startTime: 500, endTime: 1500, isBG: true },
		]);

		expect(map.get("m1")).toEqual({ laneIndex: 0, laneCount: 1 });
		expect(map.get("m2")).toEqual({ laneIndex: 0, laneCount: 1 });
		expect(map.get("b1")).toEqual({ laneIndex: 0, laneCount: 1 });
	});

	it("splits overlapping main vocal lines into two equal lanes", () => {
		const map = computeSpectrogramLaneLayout([
			{ id: "m1", startTime: 0, endTime: 2000, isBG: false },
			{ id: "m2", startTime: 1000, endTime: 3000, isBG: false },
			{ id: "m3", startTime: 5000, endTime: 6000, isBG: false },
		]);

		expect(map.get("m1")).toEqual({ laneIndex: 0, laneCount: 2 });
		expect(map.get("m2")).toEqual({ laneIndex: 1, laneCount: 2 });
		expect(map.get("m3")).toEqual({ laneIndex: 0, laneCount: 1 });
	});

	it("splits overlapping background vocal lines independently from main vocals", () => {
		const map = computeSpectrogramLaneLayout([
			{ id: "m1", startTime: 0, endTime: 4000, isBG: false },
			{ id: "b1", startTime: 500, endTime: 2000, isBG: true },
			{ id: "b2", startTime: 1000, endTime: 2500, isBG: true },
			{ id: "b3", startTime: 1500, endTime: 3000, isBG: true },
		]);

		expect(map.get("m1")).toEqual({ laneIndex: 0, laneCount: 1 });
		expect(map.get("b1")).toEqual({ laneIndex: 0, laneCount: 3 });
		expect(map.get("b2")).toEqual({ laneIndex: 1, laneCount: 3 });
		expect(map.get("b3")).toEqual({ laneIndex: 2, laneCount: 3 });
	});
});
