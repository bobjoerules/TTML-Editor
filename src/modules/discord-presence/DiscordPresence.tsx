import { invoke } from "@tauri-apps/api/core";
import { useAtomValue } from "jotai";
import { useCallback, useEffect, useRef, useState } from "react";
import { audioEngine } from "$/modules/audio/audio-engine";
import {
	audioCoverArtAtom,
	audioPlayingAtom,
	playbackRateAtom,
} from "$/modules/audio/states";
import { currentUserAtom } from "$/modules/cloud/states";
import {
	discordActivityTypeAtom,
	discordBottomLineTemplateAtom,
	discordDetailsTemplateAtom,
	discordIdleBottomTextAtom,
	discordIdleLargeImageModeAtom,
	discordIdleSmallImageModeAtom,
	discordIdleTimeoutEnabledAtom,
	discordIdleTimeoutMinutesAtom,
	discordLargeImageModeAtom,
	discordModeTemplatesAtom,
	discordPlaybackTimelineAtom,
	discordPrivacyPresetAtom,
	discordProjectElapsedAtom,
	discordRepositoryButtonAtom,
	discordRichPresenceEnabledAtom,
	discordShowProgressTimerAtom,
	discordSmallImageModeAtom,
	discordStateTemplateAtom,
	discordStatusBadgeAtom,
	discordStatusDisplayTypeAtom,
} from "$/modules/settings/states";
import { ttmlChecklistAtom } from "$/modules/ttml-checklist/states";
import {
	reviewSpectrogramLinesAtom,
	ttmlReviewFlagsAtom,
	ttmlReviewTrackAtom,
} from "$/modules/ttml-review/states";
import {
	lyricDocumentVersionAtom,
	lyricLinesAtom,
	projectIdAtom,
	saveFileNameAtom,
	selectedLinesAtom,
	selectedWordsAtom,
	ToolMode,
	toolModeAtom,
} from "$/states/main";
import { log } from "$/utils/logging";
import { InactivityTimer, shouldResetInactivity } from "./inactivity";
import {
	createDiscordTemplateContext,
	createInactiveDiscordActivity,
	createPresenceSnapshot,
	DEFAULT_DISCORD_BOTTOM_LINE_TEMPLATE,
	DEFAULT_DISCORD_DETAILS_TEMPLATE,
	DEFAULT_DISCORD_STATE_TEMPLATE,
	formatNativeDiscordActivity,
	getDefaultDiscordTemplatesForMode,
	PRESENCE_META_NAME,
	validateDiscordTemplate,
} from "./presence";
import { ProjectTimeTracker } from "./project-time";

const checkIsTauri = () =>
	typeof window !== "undefined" &&
	(Boolean((window as any).__TAURI__) ||
		Boolean((window as any).__TAURI_INTERNALS__) ||
		Boolean(import.meta.env.TAURI_ENV_PLATFORM));

export function DiscordPresence() {
	const user = useAtomValue(currentUserAtom);
	const lyrics = useAtomValue(lyricLinesAtom);
	const fileName = useAtomValue(saveFileNameAtom);
	const mode = useAtomValue(toolModeAtom);
	const selectedLineIds = useAtomValue(selectedLinesAtom);
	const selectedWordIds = useAtomValue(selectedWordsAtom);
	const playing = useAtomValue(audioPlayingAtom);
	const playbackRate = useAtomValue(playbackRateAtom);
	const audioCoverArt = useAtomValue(audioCoverArtAtom);
	const enabled = useAtomValue(discordRichPresenceEnabledAtom);
	const detailsTemplate = useAtomValue(discordDetailsTemplateAtom);
	const stateTemplate = useAtomValue(discordStateTemplateAtom);
	const bottomLineTemplate = useAtomValue(discordBottomLineTemplateAtom);
	const modeTemplates = useAtomValue(discordModeTemplatesAtom);
	const showPlaybackTimeline = useAtomValue(discordPlaybackTimelineAtom);
	const showProjectElapsed = useAtomValue(discordProjectElapsedAtom);
	const showRepositoryButton = useAtomValue(discordRepositoryButtonAtom);
	const showStatusBadge = useAtomValue(discordStatusBadgeAtom);
	const idleTimeoutEnabled = useAtomValue(discordIdleTimeoutEnabledAtom);
	const idleTimeoutMinutes = useAtomValue(discordIdleTimeoutMinutesAtom);
	const privacyPreset = useAtomValue(discordPrivacyPresetAtom);
	const largeImageMode = useAtomValue(discordLargeImageModeAtom);
	const smallImageMode = useAtomValue(discordSmallImageModeAtom);
	const idleLargeImageMode = useAtomValue(discordIdleLargeImageModeAtom);
	const idleSmallImageMode = useAtomValue(discordIdleSmallImageModeAtom);
	const idleBottomText = useAtomValue(discordIdleBottomTextAtom);
	const showProgressTimer = useAtomValue(discordShowProgressTimerAtom);
	const activityType = useAtomValue(discordActivityTypeAtom);
	const statusDisplayType = useAtomValue(discordStatusDisplayTypeAtom);
	const projectId = useAtomValue(projectIdAtom);
	const documentVersion = useAtomValue(lyricDocumentVersionAtom);
	const [inactive, setInactive] = useState(false);
	const trackerRef = useRef<ProjectTimeTracker | null>(null);
	if (!trackerRef.current) {
		trackerRef.current = new ProjectTimeTracker(window.localStorage);
	}
	const tracker = trackerRef.current;
	const prevDocVersionRef = useRef(documentVersion);
	const checklist = useAtomValue(ttmlChecklistAtom);
	const reviewLines = useAtomValue(reviewSpectrogramLinesAtom);
	const reviewTrack = useAtomValue(ttmlReviewTrackAtom);
	const reviewFlags = useAtomValue(ttmlReviewFlagsAtom);
	const reviewFlagCount = reviewFlags.length;
	const checklistTotal = checklist?.length ?? 0;
	const checklistCompleted = checklist?.filter((e) => e.completed).length ?? 0;

	useEffect(() => {
		if (!checkIsTauri() || !idleTimeoutEnabled || idleTimeoutMinutes <= 0) {
			setInactive(false);
			tracker.setPaused(false);
			return;
		}
		const timeoutMinutes = Math.min(60, Math.max(1, idleTimeoutMinutes));
		const timer = new InactivityTimer(
			timeoutMinutes * 60_000,
			(nextInactive) => {
				tracker.setPaused(nextInactive);
				setInactive(nextInactive);
			},
		);
		timer.start();
		const markActivity = (event: Event) => {
			if (!shouldResetInactivity(event.isTrusted, document.visibilityState))
				return;
			timer.reset();
			if (inactive) {
				setInactive(false);
				tracker.setPaused(false);
			}
		};
		window.addEventListener("pointerdown", markActivity, { passive: true });
		window.addEventListener("keydown", markActivity, { passive: true });
		return () => {
			timer.cancel();
			window.removeEventListener("pointerdown", markActivity);
			window.removeEventListener("keydown", markActivity);
		};
	}, [idleTimeoutEnabled, idleTimeoutMinutes, inactive, tracker]);

	useEffect(() => {
		if (documentVersion !== prevDocVersionRef.current) {
			prevDocVersionRef.current = documentVersion;
			tracker.resetProject(projectId);
			return;
		}
		if (projectId) {
			tracker.touch(projectId);
		}
	}, [projectId, documentVersion, tracker]);

	useEffect(() => {
		if (!checkIsTauri() || !enabled) return;
		const interval = window.setInterval(() => {
			if (!inactive) {
				tracker.touch(projectId);
			}
		}, 1000);
		return () => {
			window.clearInterval(interval);
			tracker.flush();
		};
	}, [projectId, tracker, enabled, inactive]);

	const publish = useCallback(() => {
		const positionSeconds = audioEngine.musicCurrentTime || 0;
		const durationSeconds = audioEngine.musicDuration || 0;
		const projectElapsedSeconds = tracker.getElapsedSeconds(projectId);
		const isReviewingExternal =
			mode === ToolMode.Review &&
			Boolean(reviewTrack) &&
			reviewTrack?.sourceType !== "current-project";
		const effectiveLyrics = isReviewingExternal && reviewTrack
			? (() => {
					const baseMeta =
						reviewTrack.metadata && reviewTrack.metadata.length > 0
							? [...reviewTrack.metadata]
							: [];
					const hasMetaKey = (keys: string[]) =>
						baseMeta.some((m) =>
							keys.includes(m.key.toLowerCase()),
						);
					const cleanTitle =
						reviewTrack.title &&
						reviewTrack.title.toLowerCase() !== "untitled track"
							? reviewTrack.title
							: "";
					const cleanArtist =
						reviewTrack.artist &&
						reviewTrack.artist.toLowerCase() !== "unknown artist"
							? reviewTrack.artist
							: "";
					if (cleanTitle && !hasMetaKey(["musicname", "title", "trackname"])) {
						baseMeta.push({ key: "musicName", value: [cleanTitle] });
					}
					if (cleanArtist && !hasMetaKey(["artists", "artist", "author"])) {
						baseMeta.push({ key: "artists", value: [cleanArtist] });
					}
					if (reviewTrack.album && !hasMetaKey(["album"])) {
						baseMeta.push({ key: "album", value: [reviewTrack.album] });
					}
					return {
						lyricLines: reviewLines ?? [],
						metadata: baseMeta,
						sections: [],
						marks: [],
					};
				})()
			: lyrics;
		const effectiveFileName =
			isReviewingExternal && reviewTrack
				? reviewTrack.fileName || ""
				: fileName;
		const snapshot = createPresenceSnapshot({
			lyrics: effectiveLyrics,
			fileName: effectiveFileName,
			mode,
			selectedLineIds,
			playing,
			positionSeconds,
			durationSeconds,
			playbackRate,
			projectElapsedSeconds,
			userProfilePhoto: user?.photoURL,
			userDisplayName: user?.displayName || user?.email?.split("@")[0],
			checklistTotal,
			checklistCompleted,
			audioCoverArt,
			reviewFlagCount: mode === ToolMode.Review ? reviewFlagCount : 0,
		});

		let meta = document.head.querySelector<HTMLMetaElement>(
			`meta[name="${PRESENCE_META_NAME}"]`,
		);
		if (!meta) {
			meta = document.createElement("meta");
			meta.name = PRESENCE_META_NAME;
			document.head.append(meta);
		}
		meta.content = JSON.stringify(snapshot);

		if (checkIsTauri() && enabled) {
			const modeDefaults = getDefaultDiscordTemplatesForMode(mode);
			const overrides = modeTemplates[mode];
			const effectiveDetailsTemplate =
				overrides?.details ??
				(mode === ToolMode.Review ? modeDefaults.details : detailsTemplate);
			const effectiveStateTemplate =
				overrides?.state ??
				(mode === ToolMode.Review ? modeDefaults.state : stateTemplate);
			const effectiveBottomLineTemplate =
				overrides?.bottomLine ??
				(mode === ToolMode.Review
					? modeDefaults.bottomLine
					: bottomLineTemplate);
			const safeDetailsTemplate = validateDiscordTemplate(
				effectiveDetailsTemplate,
			)
				? modeDefaults.details
				: effectiveDetailsTemplate;
			const safeStateTemplate = validateDiscordTemplate(effectiveStateTemplate)
				? modeDefaults.state
				: effectiveStateTemplate;
			const safeBottomLineTemplate = validateDiscordTemplate(
				effectiveBottomLineTemplate,
			)
				? modeDefaults.bottomLine
				: effectiveBottomLineTemplate;
			const context = createDiscordTemplateContext({
				snapshot,
				lyrics: effectiveLyrics,
				fileName: effectiveFileName,
				selectedLineIds,
				selectedWordIds,
			});
			const payload = inactive
				? createInactiveDiscordActivity("Working on lyrics", activityType, {
						idleLargeImageMode,
						idleSmallImageMode,
						userProfilePhoto: user?.photoURL,
						userDisplayName: user?.displayName || user?.email?.split("@")[0],
						mode,
					})
				: formatNativeDiscordActivity(snapshot, context, {
						detailsTemplate: safeDetailsTemplate,
						stateTemplate: safeStateTemplate,
						bottomLineTemplate: safeBottomLineTemplate,
						showPlaybackTimeline,
						showProjectElapsed,
						showRepositoryButton,
						activityType,
						statusDisplayType,
						showStatusBadge,
						privacyPreset,
						largeImageMode,
						smallImageMode,
						idleLargeImageMode,
						idleSmallImageMode,
						idleBottomTextTemplate: idleBottomText,
						showProgressTimer,
					});

			log("Discord RPC Activity Payload:", payload);

			invoke("set_discord_activity", { payload }).catch((error) =>
				log("Unable to update Discord presence", error),
			);
		}
	}, [
		enabled,
		detailsTemplate,
		stateTemplate,
		bottomLineTemplate,
		modeTemplates,
		fileName,
		inactive,
		lyrics,
		mode,
		playbackRate,
		playing,
		projectId,
		selectedLineIds,
		selectedWordIds,
		showPlaybackTimeline,
		showProjectElapsed,
		showRepositoryButton,
		activityType,
		statusDisplayType,
		showStatusBadge,
		tracker,
		privacyPreset,
		largeImageMode,
		smallImageMode,
		idleLargeImageMode,
		idleSmallImageMode,
		idleBottomText,
		showProgressTimer,
		user,
		checklistTotal,
		checklistCompleted,
		audioCoverArt,
		reviewLines,
		reviewTrack,
		reviewFlagCount,
	]);

	useEffect(() => {
		publish();
		if (!enabled) return;
		// Update every second while playing for smooth playback timeline.
		// When idle or paused, keep a 5-second heartbeat so any launch connection retry
		// connects automatically without requiring a manual toggle off and on.
		const intervalMs = playing ? 1000 : 5000;
		const timer = window.setInterval(publish, intervalMs);
		return () => window.clearInterval(timer);
	}, [enabled, playing, publish]);

	useEffect(() => {
		if (!checkIsTauri() || enabled) return;
		invoke("clear_discord_activity").catch((error) =>
			log("Unable to clear Discord presence", error),
		);
	}, [enabled]);

	useEffect(() => {
		if (!checkIsTauri()) return;
		const handleBeforeUnload = () => {
			void invoke("clear_discord_activity");
		};
		window.addEventListener("beforeunload", handleBeforeUnload);
		return () => {
			window.removeEventListener("beforeunload", handleBeforeUnload);
		};
	}, []);

	return null;
}
