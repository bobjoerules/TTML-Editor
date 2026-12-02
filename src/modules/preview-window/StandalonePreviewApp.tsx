import { Theme } from "@radix-ui/themes";
import type { PhysicalSize } from "@tauri-apps/api/dpi";
import { useAtom, useAtomValue, useStore } from "jotai";
import { useEffect, useRef } from "react";
import { PreviewModeSwitcher } from "$/components/PreviewModeSwitcher";
import { audioEngine } from "$/modules/audio/audio-engine";
import {
	audioCoverArtAtom,
	audioPlayingAtom,
	currentDurationAtom,
	currentTimeAtom,
} from "$/modules/audio/states/index.ts";
import {
	accentColorAtom,
	backgroundModeAtom,
	customAccentColorAtom,
	legacyDarkThemeAtom,
	useCustomAccentAtom,
} from "$/modules/settings/states";
import {
	bgFollowsDuetAtom,
	previewFullscreenAtom,
	previewShowAlbumArtworkAtom,
	showRomanLinesAtom,
	showTranslationLinesAtom,
	spicyBackgroundModeAtom,
	spicyForceLineSyncedAtom,
	spicySimpleLyricsModeAtom,
} from "$/modules/settings/states/preview";
import {
	isDarkThemeAtom,
	lyricLinesAtom,
	ToolMode,
	toolModeAtom,
} from "$/states/main";
import {
	isTauriEnv,
	sendPreviewMessage,
	subscribePreviewMessages,
} from "./previewSync";

export const StandalonePreviewApp = () => {
	const store = useStore();
	const isDarkTheme = useAtomValue(isDarkThemeAtom);
	const legacyDarkTheme = useAtomValue(legacyDarkThemeAtom);
	const accentColor = useAtomValue(accentColorAtom);
	const [previewFullscreen, setPreviewFullscreen] = useAtom(
		previewFullscreenAtom,
	);
	const savedPreFullscreenSize = useRef<PhysicalSize | null>(null);
	const wasMaximizedBeforeFullscreen = useRef(false);
	const hasMountedFullscreenRef = useRef(false);

	useEffect(() => {
		setPreviewFullscreen(false);
	}, [setPreviewFullscreen]);

	useEffect(() => {
		if (!hasMountedFullscreenRef.current) {
			hasMountedFullscreenRef.current = true;
			return;
		}
		if (isTauriEnv()) {
			void import("@tauri-apps/api/window")
				.then(({ getCurrentWindow }) => {
					const win = getCurrentWindow();
					if (previewFullscreen) {
						void Promise.all([
							win.isMaximized().catch(() => false),
							win.isFullscreen().catch(() => false),
							win.innerSize().catch(() => null),
						]).then(([isMax, isFs, size]) => {
							if (!isFs) {
								wasMaximizedBeforeFullscreen.current = isMax;
								if (!isMax && size) {
									savedPreFullscreenSize.current = size;
								}
							}
							void win.setFullscreen(true).catch(() => {});
						});
					} else {
						void win.setFullscreen(false).catch(() => {});
						const savedSize = savedPreFullscreenSize.current;
						const wasMax = wasMaximizedBeforeFullscreen.current;
						if (savedSize && !wasMax) {
							setTimeout(async () => {
								try {
									const currentFs = await win
										.isFullscreen()
										.catch(() => false);
									if (!currentFs && savedSize) {
										await win.setSize(savedSize);
									}
								} catch {}
							}, 350);
						}
					}
				})
				.catch(() => {});
		} else if (previewFullscreen) {
			if (
				!document.fullscreenElement &&
				document.documentElement.requestFullscreen
			) {
				void document.documentElement.requestFullscreen().catch(() => {});
			}
		} else if (document.fullscreenElement && document.exitFullscreen) {
			void document.exitFullscreen().catch(() => {});
		}
	}, [previewFullscreen]);

	useEffect(() => {
		const onFullscreenChange = () => {
			if (!isTauriEnv() && !document.fullscreenElement) {
				setPreviewFullscreen(false);
			}
		};
		document.addEventListener("fullscreenchange", onFullscreenChange);
		return () =>
			document.removeEventListener("fullscreenchange", onFullscreenChange);
	}, [setPreviewFullscreen]);

	useEffect(() => {
		const addClass = isDarkTheme ? "dark" : "light";
		const removeClass = isDarkTheme ? "light" : "dark";
		document.documentElement.classList.add(addClass);
		document.documentElement.classList.remove(removeClass);
	}, [isDarkTheme]);

	useEffect(() => {
		document.title = "SpicyLyrics Preview";
		store.set(toolModeAtom, ToolMode.Preview);

		if (isTauriEnv()) {
			void import("@tauri-apps/api/window")
				.then(({ getCurrentWindow }) => getCurrentWindow().show())
				.catch(() => {});
		}

		audioEngine.setExternalPlaybackState({
			currentTime: 0,
			playing: false,
			duration: 0,
			rate: 1,
		});
		audioEngine.setExternalControlHandlers({
			onSeek: (timeSeconds) => {
				void sendPreviewMessage({ type: "seek", timeSeconds });
			},
			onTogglePlay: () => {
				void sendPreviewMessage({ type: "toggle-play" });
			},
		});

		const unsubscribe = subscribePreviewMessages((msg) => {
			if (msg.type === "state") {
				store.set(lyricLinesAtom, msg.lyrics);
				store.set(audioCoverArtAtom, msg.coverArtDataUrl);
				store.set(bgFollowsDuetAtom, msg.bgFollowsDuet);
				store.set(previewShowAlbumArtworkAtom, msg.showArtwork);
				store.set(spicySimpleLyricsModeAtom, msg.spicySimple);
				store.set(spicyForceLineSyncedAtom, msg.spicyForceLineSynced);
				store.set(showRomanLinesAtom, msg.showRomanLines);
				store.set(showTranslationLinesAtom, msg.showTranslationLines);
				store.set(
					spicyBackgroundModeAtom,
					msg.spicyBackgroundMode as never,
				);
				store.set(useCustomAccentAtom, msg.useCustomAccent);
				store.set(customAccentColorAtom, msg.customAccentColor);
				store.set(backgroundModeAtom, msg.backgroundMode as never);
			} else if (msg.type === "time") {
				const latencyOffset = msg.playing
					? Math.max(0, (Date.now() - msg.sentAt) / 1000) * msg.rate
					: 0;
				const syncedTime = msg.currentTime + latencyOffset;
				audioEngine.setExternalPlaybackState({
					currentTime: syncedTime,
					playing: msg.playing,
					duration: msg.duration,
					rate: msg.rate,
				});
				store.set(audioPlayingAtom, msg.playing);
				store.set(currentDurationAtom, Math.round(msg.duration * 1000));
				store.set(currentTimeAtom, Math.round(syncedTime * 1000));
			}
		});

		const onKeyDown = (e: KeyboardEvent) => {
			const target = e.target as HTMLElement | null;
			if (
				target &&
				(target.tagName === "INPUT" ||
					target.tagName === "TEXTAREA" ||
					target.isContentEditable)
			) {
				return;
			}
			if (e.key === "Escape") {
				setPreviewFullscreen(false);
				return;
			}
			if (e.code === "Space" && !e.repeat) {
				e.preventDefault();
				void sendPreviewMessage({ type: "toggle-play" });
			}
		};
		window.addEventListener("keydown", onKeyDown);

		void sendPreviewMessage({ type: "request-sync" });

		return () => {
			window.removeEventListener("keydown", onKeyDown);
			unsubscribe();
			audioEngine.setExternalControlHandlers(null);
			audioEngine.setExternalPlaybackState(null);
		};
	}, [store]);

	return (
		<Theme
			appearance={isDarkTheme ? "dark" : "light"}
			data-legacy-dark-theme={legacyDarkTheme || undefined}
			panelBackground="translucent"
			hasBackground={true}
			accentColor={accentColor}
			style={{ width: "100vw", height: "100vh", overflow: "hidden" }}
		>
			<div style={{ width: "100%", height: "100%", position: "relative" }}>
				<PreviewModeSwitcher />
			</div>
		</Theme>
	);
};
