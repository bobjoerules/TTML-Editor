import { afterEach, describe, expect, it, vi } from "vitest";
import { checkSpicyLyricsWordSync } from "./spicyLyricsApi";

afterEach(() => {
	vi.restoreAllMocks();
});

describe("checkSpicyLyricsWordSync", () => {
	it("checks lyrics.rmmreviv.al without requiring an API key and detects syllable/word sync", async () => {
		const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
			const url = String(input);
			if (url.endsWith("/status")) {
				return new Response("{}", {
					status: 200,
					headers: { ETag: '"tag-1"' },
				});
			}
			return new Response(
				JSON.stringify({
					source: "SpicyLyrics",
					ttml: '<tt itunes:timing="Word"><body><div><p begin="0.0" end="2.0"><span begin="0.0" end="1.0">Hello</span></p></div></body></tt>',
				}),
				{ status: 200, headers: { ETag: '"tag-2"' } },
			);
		});

		const status = await checkSpicyLyricsWordSync({
			entry: {
				id: "entry-rmm-word",
				source: "spotify",
				sourceId: "3kZk3M80kQTJus45lgRKyv",
				song: "Test",
				artist: "Artist",
			},
			force: true,
		});

		expect(status).toEqual({
			state: "synced",
			syncType: "Syllable",
			source: "SpicyLyrics",
		});
		expect(
			fetchMock.mock.calls.some(([u]) =>
				String(u).startsWith("https://lyrics.rmmreviv.al/lyrics?id="),
			),
		).toBe(true);
	});

	it("detects line-only sync from lyrics.rmmreviv.al", async () => {
		vi.spyOn(globalThis, "fetch").mockResolvedValue(
			new Response(
				JSON.stringify({
					source: "AppleMusic",
					ttml: '<tt itunes:timing="Line"><body><div><p begin="0.0" end="2.0">Hello world</p></div></body></tt>',
				}),
				{ status: 200 },
			),
		);

		const status = await checkSpicyLyricsWordSync({
			entry: {
				id: "entry-rmm-line",
				source: "spotify",
				sourceId: "1234567890123456789012",
				song: "Test",
				artist: "Artist",
			},
			force: true,
		});

		expect(status).toEqual({
			state: "line-only",
			syncType: "Line",
			source: "AppleMusic",
		});
	});
});
