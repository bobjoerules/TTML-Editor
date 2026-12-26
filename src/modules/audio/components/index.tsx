/*
 * Copyright 2023-2025 Steve Xiao (stevexmh@qq.com) and contributors.
 *
 * 本源代码文件是属于 AMLL TTML Tool 项目的一部分。
 * This source code file is a part of AMLL TTML Tool project.
 * 本项目的源代码的使用受到 GNU GENERAL PUBLIC LICENSE version 3 许可证的约束，具体可以参阅以下链接。
 * Use of this source code is governed by the GNU GPLv3 license that can be found through the following link.
 *
 * https://github.com/bobjoerules/AMLL-TTML-TOOL/blob/main/LICENSE
 */

import {
	ArrowDownload24Regular,
	ChevronDownFilled,
	ChevronUpFilled,
	ClockRegular,
	MusicNote2Filled,
	PauseFilled,
	PlayFilled,
	SettingsFilled,
} from "@fluentui/react-icons";
import {
	Box,
	Button,
	Card,
	Flex,
	Grid,
	HoverCard,
	IconButton,
	Inset,
	SegmentedControl,
	Separator,
	Slider,
	Switch,
	Text,
	Tooltip,
} from "@radix-ui/themes";
import { type PrimitiveAtom, useAtom, useAtomValue, useSetAtom, useStore } from "jotai";
import { type FC, memo, useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { useTranslation } from "react-i18next";
import {
	jooxAudioSearchDialogAtom,
	settingsDialogAtom,
	settingsTabAtom,
	timeShiftPreviewActiveAtom,
} from "$/states/dialogs.ts";
import { ttmlReviewTrackAtom } from "$/modules/ttml-review/states";
import { lyricLinesAtom, ToolMode, toolModeAtom } from "$/states/main.ts";
import { useFileOpener } from "$/hooks/useFileOpener";
import { audioEngine } from "$/modules/audio/audio-engine";
import { AudioSlider } from "$/modules/audio/components/AudioSlider";
import { SpectrogramVisibilityContext } from "$/modules/audio/components/SpectrogramVisibilityContext";
import {
	activeAudioSlotAtom,
	audioPlayingAtom,
	type AudioTrackSlot,
	currentDurationAtom,
	currentTimeAtom,
	loadedAudioAtom,
	originalAudioFileAtom,
	playbackRateAtom,
	preservesPitchAtom,
	spectrogramVisibleAtom,
	vocalsAudioFileAtom,
	volumeAtom,
} from "$/modules/audio/states";
import { AuditionKeyBinding } from "$/modules/keyboard/components/AuditionKeyBinding";
import { AudioSpectrogram } from "$/modules/spectrogram/components/AudioSpectrogram";
import {
	keyPlaybackRateDownAtom,
	keyPlaybackRateResetAtom,
	keyPlaybackRateUpAtom,
	keyPlayPauseAtom,
	keySeekBackwardAtom,
	keySeekForwardAtom,
	keyVolumeDownAtom,
	keyVolumeUpAtom,
} from "$/states/keybindings.ts";
import { openFileWithDialog } from "$/utils/fileDialog.ts";
import { useKeyBindingAtom } from "$/utils/keybindings.ts";
import { msToTimestamp } from "$/utils/timestamp.ts";

const AudioPlaybackKeyBinding = memo(() => {
	const store = useStore();

	useKeyBindingAtom(keyPlayPauseAtom, () => {
		if (audioEngine.musicPlaying) audioEngine.pauseMusic();
		else audioEngine.resumeOrSeekMusic();
	}, []);

	useKeyBindingAtom(keySeekForwardAtom, () => {
		audioEngine.seekMusic(
			Math.min(audioEngine.musicCurrentTime + 5, audioEngine.musicDuration),
		);
	}, []);

	useKeyBindingAtom(keySeekBackwardAtom, () => {
		audioEngine.seekMusic(Math.max(audioEngine.musicCurrentTime - 5, 0));
	}, []);

	useKeyBindingAtom(keyVolumeUpAtom, () => {
		store.set(volumeAtom, (v) => Math.min(1, v + 0.1));
	}, [store]);

	useKeyBindingAtom(keyVolumeDownAtom, () => {
		store.set(volumeAtom, (v) => Math.max(0, v - 0.1));
	}, [store]);

	useKeyBindingAtom(keyPlaybackRateUpAtom, () => {
		store.set(playbackRateAtom, (v) => Math.min(4, v + 0.25));
	}, [store]);

	useKeyBindingAtom(keyPlaybackRateDownAtom, () => {
		store.set(playbackRateAtom, (v) => Math.max(0.25, v - 0.25));
	}, [store]);

	useKeyBindingAtom(keyPlaybackRateResetAtom, () => {
		store.set(playbackRateAtom, 1);
	}, [store]);

	return null;
});

const CurrentTimeLabel: FC = memo(() => {
	const store = useStore();
	const spanRef = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		let lastFormatted = "";
		const update = () => {
			if (!spanRef.current) return;
			const formatted = msToTimestamp(store.get(currentTimeAtom));
			if (formatted !== lastFormatted) {
				lastFormatted = formatted;
				spanRef.current.textContent = formatted;
			}
		};
		update();
		return store.sub(currentTimeAtom, update);
	}, [store]);

	return (
		<Text
			size="2"
			style={{
				minWidth: "5.5em",
				textAlign: "left",
				color: "var(--audio-bar-text, inherit)",
			}}
		>
			<span ref={spanRef}>{msToTimestamp(store.get(currentTimeAtom))}</span>
		</Text>
	);
});

export interface AudioControlsProps {
	hideKeyBindings?: boolean;
	onDownloadAudio?: () => void;
	showDownloadAudioButton?: boolean;
	spectrogramVisibleAtomOverride?: PrimitiveAtom<boolean>;
}

export const AudioControls: FC<AudioControlsProps> = memo(({
	hideKeyBindings = false,
	onDownloadAudio,
	showDownloadAudioButton = false,
	spectrogramVisibleAtomOverride,
}) => {
	const store = useStore();
	const setJooxAudioSearch = useSetAtom(jooxAudioSearchDialogAtom);
	const [audioLoaded, setAudioLoaded] = useState(false);
	const [playbackRate, setPlaybackRate] = useAtom(playbackRateAtom);
	const [preservesPitch, setPreservesPitch] = useAtom(preservesPitchAtom);
	const activeSpectrogramAtom =
		spectrogramVisibleAtomOverride ?? spectrogramVisibleAtom;
	const [spectrogramVisible, setSpectrogramVisible] = useAtom(
		activeSpectrogramAtom,
	);
	const currentDuration = useAtomValue(currentDurationAtom);
	const [audioPlaying, setAudioPlaying] = useAtom(audioPlayingAtom);
	const [volume, setVolume] = useAtom(volumeAtom);
	const [timeShiftActive, setTimeShiftActive] = useAtom(
		timeShiftPreviewActiveAtom,
	);
	const setSettingsOpen = useSetAtom(settingsDialogAtom);
	const setSettingsTab = useSetAtom(settingsTabAtom);
	const { openFile } = useFileOpener();
	const { t } = useTranslation();

	const handleDownloadAudioAction = useCallback(() => {
		if (onDownloadAudio) {
			onDownloadAudio();
			return;
		}
		const toolMode = store.get(toolModeAtom);
		const reviewTrack = store.get(ttmlReviewTrackAtom);
		if (
			toolMode === ToolMode.Review &&
			reviewTrack &&
			reviewTrack.sourceType !== "current-project"
		) {
			const rawTitle = reviewTrack.title?.trim() || "";
			const rawArtist = reviewTrack.artist?.trim() || "";
			setJooxAudioSearch({
				open: true,
				title: rawTitle.toLowerCase() === "untitled track" ? "" : rawTitle,
				artist: rawArtist.toLowerCase() === "unknown artist" ? "" : rawArtist,
			});
			return;
		}
		const lyrics = store.get(lyricLinesAtom);
		const titleMeta = lyrics?.metadata?.find((m) => {
			const key = (m?.key || (m as any)?.name || "").toLowerCase();
			return key === "musicname" || key === "title" || key === "trackname";
		});
		const artistMeta = lyrics?.metadata?.find((m) => {
			const key = (m?.key || (m as any)?.name || "").toLowerCase();
			return key === "artists" || key === "artist" || key === "author";
		});
		const title = titleMeta?.value?.[0]?.trim() || "";
		const artist = artistMeta?.value?.[0]?.trim() || "";
		setJooxAudioSearch({
			open: true,
			title,
			artist,
		});
	}, [onDownloadAudio, setJooxAudioSearch, store]);

	const [activeSlot, setActiveSlot] = useAtom(activeAudioSlotAtom);
	const [originalTrack, setOriginalTrack] = useAtom(originalAudioFileAtom);
	const [vocalsTrack, setVocalsTrack] = useAtom(vocalsAudioFileAtom);
	const loadedAudio = useAtomValue(loadedAudioAtom);

	useEffect(() => {
		if (activeSlot === "original" && loadedAudio && loadedAudio.size > 0) {
			setOriginalTrack(loadedAudio);
		}
	}, [activeSlot, loadedAudio, setOriginalTrack]);

	const switchAudioTrackSlot = useCallback(
		async (nextSlot: AudioTrackSlot) => {
			if (nextSlot === activeSlot) return;
			const target = nextSlot === "original" ? originalTrack : vocalsTrack;
			if (!target || target.size === 0) return;
			const prevTime = audioEngine.musicCurrentTime || 0;
			const wasPlaying = audioEngine.musicPlaying;
			setActiveSlot(nextSlot);
			try {
				await audioEngine.loadMusic(target);
				if (prevTime > 0) {
					audioEngine.seekMusic(prevTime);
				}
				if (wasPlaying) {
					await audioEngine.resumeOrSeekMusic();
				}
			} catch (err) {
				console.warn("Failed to switch audio track:", err);
			}
		},
		[activeSlot, originalTrack, vocalsTrack, setActiveSlot],
	);

	const onLoadMusicSlot = useCallback(
		async (slot: AudioTrackSlot) => {
			const file = await openFileWithDialog({
				multiple: false,
				filters: [
					{
						name: "Audio",
						extensions: ["mp3", "flac", "wav", "ogg", "m4a", "opus", "webm"],
					},
				],
			});
			if (!file || Array.isArray(file)) return;
			if (slot === "original") {
				setOriginalTrack(file);
				setActiveSlot("original");
				openFile(file);
			} else {
				setVocalsTrack(file);
				setActiveSlot("vocals");
				const prevTime = audioEngine.musicCurrentTime || 0;
				const wasPlaying = audioEngine.musicPlaying;
				await audioEngine.loadMusic(file);
				if (prevTime > 0) {
					audioEngine.seekMusic(prevTime);
				}
				if (wasPlaying) {
					await audioEngine.resumeOrSeekMusic();
				}
			}
		},
		[openFile, setActiveSlot, setOriginalTrack, setVocalsTrack],
	);

	const onTogglePlay = useCallback(() => {
		if (audioEngine.musicPlaying) {
			audioEngine.pauseMusic();
		} else {
			audioEngine.resumeOrSeekMusic();
		}
	}, []);

	useEffect(() => {
		const onMusicLoad = () => {
			setAudioLoaded(true);
			setAudioPlaying(false);
		};
		const onMusicUnload = () => {
			setAudioLoaded(false);
			setAudioPlaying(false);
		};
		const onMusicPause = () => {
			setAudioPlaying(false);
		};
		const onMusicResume = () => {
			setAudioPlaying(true);
		};
		const onVolumeChange = () => {
			setVolume(audioEngine.volume);
		};
		setAudioLoaded(audioEngine.musicLoaded);
		setAudioPlaying(audioEngine.musicPlaying);
		audioEngine.addEventListener("music-load", onMusicLoad);
		audioEngine.addEventListener("music-unload", onMusicUnload);
		audioEngine.addEventListener("music-pause", onMusicPause);
		audioEngine.addEventListener("music-resume", onMusicResume);
		audioEngine.addEventListener("volume-change", onVolumeChange);
		return () => {
			audioEngine.removeEventListener("music-load", onMusicLoad);
			audioEngine.removeEventListener("music-unload", onMusicUnload);
			audioEngine.removeEventListener("music-pause", onMusicPause);
			audioEngine.removeEventListener("music-resume", onMusicResume);
			audioEngine.removeEventListener("volume-change", onVolumeChange);
		};
	}, [setAudioPlaying, setVolume]);

	useEffect(() => {
		audioEngine.volume = volume;
	}, [volume]);

	useEffect(() => {
		audioEngine.musicPlayBackRate = playbackRate;
	}, [playbackRate]);

	useEffect(() => {
		audioEngine.preservesPitch = preservesPitch;
	}, [preservesPitch]);

	return (
		<SpectrogramVisibilityContext.Provider value={activeSpectrogramAtom}>
			<Box
				data-guide-target="audio"
			m="0"
			style={{
				backgroundColor:
					"var(--audio-bar-bg, var(--titlebar-bg, var(--color-panel-translucent)))",
				backdropFilter:
					"var(--audio-bar-backdrop-filter, var(--titlebar-backdrop-filter, blur(var(--custom-backdrop-blur, 16px)) saturate(160%)))",
				WebkitBackdropFilter:
					"var(--audio-bar-backdrop-filter, var(--titlebar-backdrop-filter, blur(var(--custom-backdrop-blur, 16px)) saturate(160%)))",
				borderTop: "1px solid var(--gray-a4)",
				height: "100%",
				minHeight: 0,
				borderRadius: 0,
			}}
		>
			{!hideKeyBindings && <AudioPlaybackKeyBinding />}
			{!hideKeyBindings && <AuditionKeyBinding />}
			<Flex direction="column">
				<div style={{ display: spectrogramVisible ? "flex" : "none" }}>
					<AudioSpectrogram />
				</div>
				<Flex align="center" px="2" gapX="2">
					<HoverCard.Root>
						<HoverCard.Trigger>
							<IconButton
								my="2"
								variant="soft"
								title={t("audioPanel.audioMenu", "Audio Menu")}
							>
								<MusicNote2Filled />
							</IconButton>
						</HoverCard.Trigger>
						<HoverCard.Content>
							<Flex direction="column" align="center">
								<Grid columns="0fr 7em 2em" gap="2" align="baseline">
									<Text wrap="nowrap">{t("audioPanel.volume", "Volume")}</Text>
									<Slider
										min={0}
										max={1}
										value={[volume]}
										step={0.01}
										onValueChange={(v) => setVolume(v[0])}
									/>
									<Text wrap="nowrap" color="gray" size="1">
										{(volume * 100).toFixed()}%
									</Text>
									<Text wrap="nowrap">
										{t("audioPanel.playbackRate", "Playback Speed")}
									</Text>
									<Slider
										min={0.1}
										max={2}
										value={[playbackRate]}
										step={0.05}
										onValueChange={(v) => setPlaybackRate(v[0])}
									/>
									<Text wrap="nowrap" color="gray" size="1">
										{playbackRate.toFixed(2)}x
									</Text>
									<Text wrap="nowrap">
										{t("audioPanel.preservesPitch", "Preserve Pitch")}
									</Text>
									<Flex align="center" gap="2">
										<Switch
											checked={preservesPitch}
											onCheckedChange={setPreservesPitch}
										/>
									</Flex>
									<Text wrap="nowrap" color="gray" size="1">
										{preservesPitch ? "ON" : "OFF"}
									</Text>
								</Grid>
								<Separator size="4" my="2" />
								<Flex gap="2" width="100%">
									<Button
										size="1"
										variant={timeShiftActive ? "solid" : "soft"}
										color={timeShiftActive ? undefined : "gray"}
										style={{ flex: 1, cursor: "pointer" }}
										onClick={() => {
											setTimeShiftActive((prev) => !prev);
											if (!spectrogramVisible) setSpectrogramVisible(true);
										}}
										title={t("timeShiftDialog.title", "Time Shift")}
									>
										<ClockRegular />
										{t("timeShiftDialog.title", "Time Shift")}
									</Button>
									<Button
										size="1"
										variant="soft"
										color="gray"
										style={{ flex: 1, cursor: "pointer", whiteSpace: "nowrap" }}
										onClick={() => {
											setSettingsTab("audio");
											setSettingsOpen(true);
										}}
										title={t("spectrogram.settings", "Spectrogram Settings")}
									>
										<SettingsFilled />
										{t("audioPanel.settingsShort", "Settings")}
									</Button>
								</Flex>
								<Flex gap="2" width="100%" mt="2">
									<Button
										size="1"
										variant="soft"
										style={{ flex: 1, cursor: "pointer" }}
										onClick={() => void onLoadMusicSlot("original")}
									>
										{t("audioPanel.loadOriginal", "Load Original")}
									</Button>
									<Button
										size="1"
										variant="soft"
										color="purple"
										style={{ flex: 1, cursor: "pointer" }}
										onClick={() => void onLoadMusicSlot("vocals")}
									>
										{t("audioPanel.loadVocals", "Load Vocals")}
									</Button>
								</Flex>
								{originalTrack && vocalsTrack && (
									<SegmentedControl.Root
										size="1"
										mt="2"
										style={{ width: "100%" }}
										value={activeSlot}
										onValueChange={(v) =>
											void switchAudioTrackSlot(v as AudioTrackSlot)
										}
									>
										<SegmentedControl.Item value="original">
											{t("audioPanel.originalTrack", "Original")}
										</SegmentedControl.Item>
										<SegmentedControl.Item value="vocals">
											{t("audioPanel.vocalsTrack", "Vocals")}
										</SegmentedControl.Item>
									</SegmentedControl.Root>
								)}
								<Button
									size="1"
									variant="soft"
									color="orange"
									mt="2"
									style={{ width: "100%", cursor: "pointer" }}
									onClick={handleDownloadAudioAction}
								>
									<ArrowDownload24Regular style={{ width: 14, height: 14 }} />
									{t("audioPanel.downloadAudioBeta", "Download Audio (Beta)")}
								</Button>
								<Button
									size="1"
									variant="soft"
									color="gray"
									mt="2"
									style={{ width: "100%", cursor: "pointer" }}
									onClick={async () => {
										await audioEngine.recreateContext();
										toast.success(
											t("audioPanel.audioResetSuccess", "Audio engine reset"),
										);
									}}
								>
									{t("audioPanel.resetAudio", "Reset Audio Engine")}
								</Button>
							</Flex>
						</HoverCard.Content>
					</HoverCard.Root>
					{originalTrack && vocalsTrack && (
						<SegmentedControl.Root
							size="1"
							value={activeSlot}
							onValueChange={(v) =>
								void switchAudioTrackSlot(v as AudioTrackSlot)
							}
						>
							<SegmentedControl.Item value="original">
								{t("audioPanel.originalTrack", "Original")}
							</SegmentedControl.Item>
							<SegmentedControl.Item value="vocals">
								{t("audioPanel.vocalsTrack", "Vocals")}
							</SegmentedControl.Item>
						</SegmentedControl.Root>
					)}
					{(onDownloadAudio || showDownloadAudioButton) && (
						<Tooltip
							content={t(
								"audioPanel.downloadAudioBeta",
								"Download Audio (Beta)",
							)}
						>
							<IconButton
								my="2"
								variant="soft"
								color="orange"
								onClick={handleDownloadAudioAction}
								title={t(
									"audioPanel.downloadAudioBeta",
									"Download Audio (Beta)",
								)}
							>
								<ArrowDownload24Regular />
							</IconButton>
						</Tooltip>
					)}
					<Tooltip content={t("audioPanel.playPause", "Play / Pause Music")}>
						<IconButton
							my="2"
							ml="0"
							variant="soft"
							disabled={!audioLoaded}
							onClick={onTogglePlay}
						>
							{audioPlaying ? <PauseFilled /> : <PlayFilled />}
						</IconButton>
					</Tooltip>
					<CurrentTimeLabel />
					<AudioSlider />
					<Text
						size="2"
						style={{
							minWidth: "5.5em",
							color: "var(--audio-bar-text, inherit)",
						}}
					>
						{msToTimestamp(currentDuration)}
					</Text>
					<Tooltip
						content={t(
							"audioPanel.expandSpectrogram",
							"Expand / Collapse Spectrogram",
						)}
					>
						<IconButton
							my="2"
							ml="0"
							variant="soft"
							onClick={() => setSpectrogramVisible(!spectrogramVisible)}
						>
							{spectrogramVisible ? <ChevronDownFilled /> : <ChevronUpFilled />}
						</IconButton>
					</Tooltip>
				</Flex>
			</Flex>
		</Box>
		</SpectrogramVisibilityContext.Provider>
	);
});

export default AudioControls;
