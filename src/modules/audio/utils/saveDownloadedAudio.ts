const isTauriEnv = () =>
	typeof window !== "undefined" &&
	(Boolean((window as any).__TAURI__) ||
		Boolean((window as any).__TAURI_INTERNALS__) ||
		Boolean(import.meta.env.TAURI_ENV_PLATFORM));

export function sanitizeAudioFileName(fileName: string): string {
	const cleaned = fileName.replace(/[/\\?%*:|"<>]/g, "-").trim();
	return cleaned || "audio.mp3";
}

/**
 * Saves a downloaded audio File into the user's configured folder on desktop (Tauri)
 * using the native Rust `save_audio_to_folder` command so it works across restarts
 * and any folder (including external drives) without fs-scope restrictions.
 */
export async function saveDownloadedAudioToFolder(
	file: File,
	folder: string,
): Promise<string | null> {
	const targetFolder = folder.trim();
	if (!targetFolder || !isTauriEnv() || !file || file.size === 0) {
		return null;
	}
	try {
		const { invoke } = await import("@tauri-apps/api/core");
		const bytes = new Uint8Array(await file.arrayBuffer());
		const fullPath = await invoke<string>("save_audio_to_folder", {
			folder: targetFolder,
			fileName: sanitizeAudioFileName(file.name),
			data: Array.from(bytes),
		});
		try {
			const { toast } = await import("react-toastify");
			toast.success(`Saved audio to ${fullPath}`, { autoClose: 3000 });
		} catch {
			// ignore toast failure
		}
		return fullPath;
	} catch (err) {
		console.warn("Failed to save downloaded audio to folder:", err);
		try {
			const { toast } = await import("react-toastify");
			toast.error(
				`Could not save audio to folder: ${err instanceof Error ? err.message : String(err)}`,
			);
		} catch {
			// ignore toast failure
		}
		return null;
	}
}
