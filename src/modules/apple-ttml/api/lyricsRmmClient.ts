export const LYRICS_RMM_BASE_URL = "https://lyrics.rmmreviv.al";

let latestEtag: string | null = null;
let primePromise: Promise<void> | null = null;

function captureEtag(res: Response): void {
	const tag = res?.headers?.get?.("ETag");
	if (tag) {
		latestEtag = tag;
	}
}

/**
 * Primes the rolling ETag from `/status` so subsequent `/lyrics` requests
 * include `If-None-Match` and unlock SpicyLyrics results.
 */
export async function primeLyricsRmmEtag(): Promise<void> {
	if (latestEtag) return;
	if (!primePromise) {
		primePromise = (async () => {
			try {
				const res = await fetch(`${LYRICS_RMM_BASE_URL}/status`);
				captureEtag(res);
			} catch {
				// Best-effort priming; subsequent requests can still succeed and capture ETag
			} finally {
				primePromise = null;
			}
		})();
	}
	await primePromise;
}

/**
 * Fetches from `lyrics.rmmreviv.al` while automatically priming and echoing
 * the latest `ETag` header as `If-None-Match`.
 */
export async function fetchLyricsRmm(
	urlOrPath: string,
	init: RequestInit = {},
): Promise<Response> {
	const url = urlOrPath.startsWith("http")
		? urlOrPath
		: `${LYRICS_RMM_BASE_URL}${urlOrPath}`;

	if (!latestEtag && !url.endsWith("/status")) {
		await primeLyricsRmmEtag();
	}

	const headers = new Headers(init.headers);
	if (latestEtag && !headers.has("If-None-Match")) {
		headers.set("If-None-Match", latestEtag);
	}

	const res = await fetch(url, { ...init, headers });
	captureEtag(res);
	return res;
}
