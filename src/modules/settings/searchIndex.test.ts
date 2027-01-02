import { describe, expect, it } from "vitest";
import { filterSettings, SETTINGS_SEARCH_ITEMS } from "./searchIndex";

describe("Settings searchIndex", () => {
	it("returns empty array for empty or whitespace query", () => {
		expect(filterSettings("")).toEqual([]);
		expect(filterSettings("   ")).toEqual([]);
	});

	it("finds theme and appearance settings", () => {
		const results = filterSettings("theme");
		expect(results.length).toBeGreaterThan(0);
		const hasBuiltin = results.some((r) => r.id === "appearance-themes");
		const hasThemeMode = results.some((r) => r.id === "appearance-theme-mode");
		expect(hasBuiltin).toBe(true);
		expect(hasThemeMode).toBe(true);
	});

	it("finds audio and equalizer settings", () => {
		const results = filterSettings("equalizer");
		expect(results.length).toBeGreaterThan(0);
		expect(results[0].tab).toBe("audio");
	});

	it("finds sync and offset settings", () => {
		const results = filterSettings("offset");
		expect(results.length).toBeGreaterThan(0);
		const ids = results.map((r) => r.id);
		expect(ids).toContain("editor-sync-offset");
	});

	it("handles multi-term queries", () => {
		const results = filterSettings("smart word");
		expect(results.length).toBeGreaterThan(0);
		expect(results.every((r) => r.tab === "editor")).toBe(true);
	});

	it("finds review empty state setting", () => {
		const results = filterSettings("review");
		expect(results.length).toBeGreaterThan(0);
		expect(results.some((r) => r.id === "editor-show-review-empty")).toBe(true);
	});

	it("places reorganized settings in their proper tabs", () => {
		const latency = filterSettings("latency");
		expect(latency[0]?.tab).toBe("audio");

		const trigger = filterSettings("keybinding trigger");
		expect(trigger[0]?.tab).toBe("keybinding");

		const clickSeek = filterSettings("click synced word");
		expect(clickSeek[0]?.id).toBe("editor-click-word-seek");
		expect(clickSeek[0]?.tab).toBe("editor");

		const checklist = filterSettings("spotify play stats");
		expect(checklist[0]?.tab).toBe("common");

		const ai = filterSettings("ollama");
		expect(ai[0]?.tab).toBe("ai");
	});

	it("ranks exact title matches ahead of descriptions", () => {
		const results = filterSettings("winter effect");
		expect(results[0]?.id).toBe("appearance-winter-effect");
	});

	it("excludes desktopOnly settings when includeDesktopOnly is false", () => {
		const desktopResults = filterSettings("discord", {
			includeDesktopOnly: true,
		});
		const webResults = filterSettings("discord", {
			includeDesktopOnly: false,
		});
		expect(desktopResults.some((r) => r.id === "discord-rpc")).toBe(true);
		expect(webResults.some((r) => r.id === "discord-rpc")).toBe(false);
	});

	it("has valid tab definitions and unique ids for all indexed items", () => {
		const validTabs = [
			"common",
			"account",
			"editor",
			"files",
			"audio",
			"keybinding",
			"appearance",
			"ai",
			"discord",
			"dev",
			"about",
		];
		const seenIds = new Set<string>();
		for (const item of SETTINGS_SEARCH_ITEMS) {
			expect(validTabs).toContain(item.tab);
			expect(item.title.length).toBeGreaterThan(0);
			expect(item.section.length).toBeGreaterThan(0);
			expect(seenIds.has(item.id)).toBe(false);
			seenIds.add(item.id);
		}
	});
});
