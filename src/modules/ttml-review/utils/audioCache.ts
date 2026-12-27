import { openDB } from "idb";

const DB_NAME = "ttml-review-audio-cache";
const STORE_NAME = "tracks";
const DB_VERSION = 1;

interface CachedReviewAudioRecord {
	key: string;
	fileName: string;
	type: string;
	blob: Blob;
	savedAt: number;
}

export function normalizeReviewAudioKey(title: string, artist: string): string {
	const t = title.trim().toLowerCase().replace(/\s+/g, " ");
	const a = artist.trim().toLowerCase().replace(/\s+/g, " ");
	if (!t && !a) return "";
	return `${a}::${t}`;
}

async function getDb() {
	return openDB(DB_NAME, DB_VERSION, {
		upgrade(db) {
			if (!db.objectStoreNames.contains(STORE_NAME)) {
				db.createObjectStore(STORE_NAME, { keyPath: "key" });
			}
		},
	});
}

export async function getCachedReviewAudio(
	title: string,
	artist: string,
): Promise<File | null> {
	const key = normalizeReviewAudioKey(title, artist);
	if (!key) return null;
	try {
		const db = await getDb();
		const record = (await db.get(STORE_NAME, key)) as
			| CachedReviewAudioRecord
			| undefined;
		if (!record || !record.blob || record.blob.size === 0) return null;
		const file = new File([record.blob], record.fileName || `${title}.mp3`, {
			type: record.type || record.blob.type || "audio/mpeg",
		});
		(file as File & { isAutoDownloaded?: boolean }).isAutoDownloaded = true;
		return file;
	} catch (err) {
		console.warn("Failed to read cached review audio:", err);
		return null;
	}
}

export async function saveCachedReviewAudio(
	title: string,
	artist: string,
	file: File,
): Promise<void> {
	const key = normalizeReviewAudioKey(title, artist);
	if (!key || !file || file.size === 0) return;
	try {
		const db = await getDb();
		const record: CachedReviewAudioRecord = {
			key,
			fileName: file.name || `${title}.mp3`,
			type: file.type || "audio/mpeg",
			blob: file,
			savedAt: Date.now(),
		};
		await db.put(STORE_NAME, record);
	} catch (err) {
		console.warn("Failed to cache review audio:", err);
	}
}
