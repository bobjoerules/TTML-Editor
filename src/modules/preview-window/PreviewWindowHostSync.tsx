import { useAtomValue, useStore } from "jotai";
import { useCallback, useEffect, useRef } from "react";
import { audioEngine } from "$/modules/audio/audio-engine";
import { audioCoverArtAtom } from "$/modules/audio/states/index.ts";
import {
	backgroundModeAtom,
	customAccentColorAtom,
	useCustomAccentAtom,
} from "$/modules/settings/states";
import {
	bgFollowsDuetAtom,
	previewShowAlbumArtworkAtom,
	showRomanLinesAtom,
	showTranslationLinesAtom,
	spicyBackgroundModeAtom,
	spicyForceLineSyncedAtom,
	spicySimpleLyricsModeAtom,
} from "$/modules/settings/states/preview";
import { lyricLinesAtom } from "$/states/main";
import {
	blobUrlToDataUrl,
	sendPreviewMessage,
	subscribePreviewMessages,
} from "./previewSync";

export const PreviewWindowHostSync = () => {
	const store = useStore();
	const activeRef = useRef(false);
	const coverDataUrlRef = useRef<string | null>(null);
	const lastTimeSentAtRef = useRef(0);

	const lyrics = useAtomValue(lyricLinesAtom);
	const coverArt = useAtomValue(audioCoverArtAtom);
	const bgFollowsDuet = useAtomValue(bgFollowsDuetAtom);
	const showArtwork = useAtomValue(previewShowAlbumArtworkAtom);
	const spicySimple = useAtomValue(spicySimpleLyricsModeAtom);
	const spicyForceLineSynced = useAtomValue(spicyForceLineSyncedAtom);
	const showRomanLines = useAtomValue(showRomanLinesAtom);
	const showTranslationLines = useAtomValue(showTranslationLinesAtom);
	const spicyBackgroundMode = useAtomValue(spicyBackgroundModeAtom);
	const useCustomAccent = useAtomValue(useCustomAccentAtom);
	const customAccentColor = useAtomValue(customAccentColorAtom);
	const backgroundMode = useAtomValue(backgroundModeAtom);

	const broadcastState = useCallback(() => {
		if (!activeRef.current) return;
		void sendPreviewMessage({
			type: "state",
			lyrics: store.get(lyricLinesAtom),
			coverArtDataUrl: coverDataUrlRef.current,
			bgFollowsDuet: store.get(bgFollowsDuetAtom),
			showArtwork: store.get(previewShowAlbumArtworkAtom),
			spicySimple: store.get(spicySimpleLyricsModeAtom),
			spicyForceLineSynced: store.get(spicyForceLineSyncedAtom),
			showRomanLines: store.get(showRomanLinesAtom),
			showTranslationLines: store.get(showTranslationLinesAtom),
			spicyBackgroundMode: store.get(spicyBackgroundModeAtom),
			useCustomAccent: store.get(useCustomAccentAtom),
			customAccentColor: store.get(customAccentColorAtom),
			backgroundMode: store.get(backgroundModeAtom),
		});
	}, [store]);

	const broadcastTime = useCallback((force = false) => {
		if (!activeRef.current) return;
		const now = Date.now();
		if (!force && now - lastTimeSentAtRef.current < 32) return;
		lastTimeSentAtRef.current = now;
		void sendPreviewMessage({
			type: "time",
			currentTime: audioEngine.musicCurrentTime,
			playing: audioEngine.musicPlaying,
			duration: audioEngine.musicDuration,
			rate: audioEngine.musicPlayBackRate,
			sentAt: now,
		});
	}, []);

	useEffect(() => {
		let cancelled = false;
		void blobUrlToDataUrl(coverArt).then((dataUrl) => {
			if (cancelled) return;
			coverDataUrlRef.current = dataUrl;
			broadcastState();
		});
		return () => {
			cancelled = true;
		};
	}, [coverArt, broadcastState]);

	useEffect(() => {
		broadcastState();
	}, [
		lyrics,
		bgFollowsDuet,
		showArtwork,
		spicySimple,
		spicyForceLineSynced,
		showRomanLines,
		showTranslationLines,
		spicyBackgroundMode,
		useCustomAccent,
		customAccentColor,
		backgroundMode,
		broadcastState,
	]);

	useEffect(() => {
		const onTimeUpdate = () => broadcastTime(false);
		const onImmediate = () => broadcastTime(true);

		audioEngine.addEventListener("music-timeupdate", onTimeUpdate);
		audioEngine.addEventListener("music-seeked", onImmediate);
		audioEngine.addEventListener("music-resume", onImmediate);
		audioEngine.addEventListener("music-pause", onImmediate);
		audioEngine.addEventListener("music-load", onImmediate);
		audioEngine.addEventListener("music-unload", onImmediate);
		audioEngine.addEventListener("music-playback-rate-change", onImmediate);

		const unsubscribe = subscribePreviewMessages((msg) => {
			if (msg.type === "request-sync") {
				activeRef.current = true;
				broadcastState();
				broadcastTime(true);
			} else if (msg.type === "seek") {
				void audioEngine.resumeOrSeekMusic(msg.timeSeconds);
			} else if (msg.type === "toggle-play") {
				if (audioEngine.musicPlaying) {
					audioEngine.pauseMusic();
				} else {
					void audioEngine.resumeOrSeekMusic();
				}
			}
		});

		return () => {
			unsubscribe();
			audioEngine.removeEventListener("music-timeupdate", onTimeUpdate);
			audioEngine.removeEventListener("music-seeked", onImmediate);
			audioEngine.removeEventListener("music-resume", onImmediate);
			audioEngine.removeEventListener("music-pause", onImmediate);
			audioEngine.removeEventListener("music-load", onImmediate);
			audioEngine.removeEventListener("music-unload", onImmediate);
			audioEngine.removeEventListener(
				"music-playback-rate-change",
				onImmediate,
			);
		};
	}, [broadcastState, broadcastTime]);

	return null;
};
