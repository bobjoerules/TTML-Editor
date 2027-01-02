import resources from "virtual:i18next-loader";
import {
	ArrowDownload24Regular,
	Cloud24Regular,
	ContentView24Regular,
	Cut24Regular,
	Database24Regular,
	Flag24Regular,
	History24Regular,
	Keyboard12324Regular,
	LocalLanguage24Regular,
	PaddingLeft24Regular,
	PaddingRight24Regular,
	Save24Regular,
	Sparkle24Regular,
	Speaker224Regular,
	Stack24Regular,
	TextWrap24Regular,
	Timer24Regular,
	TopSpeed24Regular,
	VideoBackgroundEffect24Regular,
} from "@fluentui/react-icons";
import {
	Badge,
	Box,
	Button,
	Card,
	Flex,
	Heading,
	SegmentedControl,
	Select,
	Slider,
	Switch,
	Text,
	TextArea,
	TextField,
} from "@radix-ui/themes";
import { isTauri } from "@tauri-apps/api/core";
import { useAtom, useSetAtom } from "jotai";
import { useTranslation } from "react-i18next";
import { playbackRateAtom, volumeAtom } from "$/modules/audio/states";
import { segmentationIgnoreListTextAtom } from "$/modules/segmentation/states";
import {
	allowConsecutiveBackgroundLinesAtom,
	audioDownloadFolderAtom,
	autoLoadCloudAudioAtom,
	autoSplitTrailingSpaceOnInputAtom,
	autosaveEnabledAtom,
	autosaveIntervalAtom,
	autosaveLimitAtom,
	compactBGInSyncAtom,
	downloadAudioOnLyricImportAtom,
	geniusCategorizationEnabledAtom,
	highlightUnsyncedWordsInEditorAtom,
	keepPlayingWordInViewAtom,
	LayoutMode,
	type LyricImportAudioSource,
	layoutModeAtom,
	lyricImportAudioSourceAtom,
	normalizeApostrophesOnImportAtom,
	normalizeCyrillicEsOnImportAtom,
	openSpotMatchAfterSaveAtom,
	SyncJudgeMode,
	smartFirstWordAtom,
	smartLastWordAtom,
	smartWordAnywhereAtom,
	splitOccupiedWordAtPlayheadAtom,
	syncJudgeModeAtom,
	wrapLyricLinesAtom,
} from "$/modules/settings/states";
import {
	type AutoSegmentSyncMode,
	autoSegmentOnLineSyncAtom,
	autoSegmentSyncModeAtom,
	clickSyncedWordToSeekAtom,
	enableUpcomingWordHighlightAtom,
	syncCommitOffsetAtom,
	syncTimeOffsetAtom,
	upcomingWordHighlightColorAtom,
	upcomingWordHighlightThresholdAtom,
} from "$/modules/settings/states/sync";
import {
	checklistShowPlayStatsAtom,
	checklistShowUploadedToDbAtom,
	checklistShowWordLineCountAtom,
} from "$/modules/ttml-checklist/states";
import { showReviewInEmptyStateAtom } from "$/modules/ttml-review/states";
import { latencyTestDialogAtom } from "$/states/dialogs.ts";
import { UIScaleSetting } from "./UIScaleSetting";

export type CommonSettingsSection =
	| "general"
	| "editor"
	| "files"
	| "audio"
	| "all";

export const SettingsCommonTab = ({
	section = "general",
	filterItemIds,
}: {
	section?: CommonSettingsSection;
	filterItemIds?: Set<string>;
}) => {
	const shouldShow = (id: string) => !filterItemIds || filterItemIds.has(id);
	const setLatencyDialogOpen = useSetAtom(latencyTestDialogAtom);
	const languageOptions: readonly string[] = Object.keys(resources);
	const [layoutMode, setLayoutMode] = useAtom(layoutModeAtom);
	const [syncJudgeMode, setSyncJudgeMode] = useAtom(syncJudgeModeAtom);
	const [smartFirstWord, setSmartFirstWord] = useAtom(smartFirstWordAtom);
	const [smartWordAnywhere, setSmartWordAnywhere] = useAtom(
		smartWordAnywhereAtom,
	);
	const [smartLastWord, setSmartLastWord] = useAtom(smartLastWordAtom);
	const [splitOccupiedWordAtPlayhead, setSplitOccupiedWordAtPlayhead] = useAtom(
		splitOccupiedWordAtPlayheadAtom,
	);
	const [autoSplitTrailingSpaceOnInput, setAutoSplitTrailingSpaceOnInput] =
		useAtom(autoSplitTrailingSpaceOnInputAtom);
	const [volume, setVolume] = useAtom(volumeAtom);
	const [playbackRate, setPlaybackRate] = useAtom(playbackRateAtom);
	const [autosaveEnabled, setAutosaveEnabled] = useAtom(autosaveEnabledAtom);
	const [autosaveInterval, setAutosaveInterval] = useAtom(autosaveIntervalAtom);
	const [autosaveLimit, setAutosaveLimit] = useAtom(autosaveLimitAtom);
	const [autoLoadCloudAudio, setAutoLoadCloudAudio] = useAtom(
		autoLoadCloudAudioAtom,
	);
	const [downloadAudioOnLyricImport, setDownloadAudioOnLyricImport] = useAtom(
		downloadAudioOnLyricImportAtom,
	);
	const [lyricImportAudioSource, setLyricImportAudioSource] = useAtom(
		lyricImportAudioSourceAtom,
	);
	const [audioDownloadFolder, setAudioDownloadFolder] = useAtom(
		audioDownloadFolderAtom,
	);
	const isDesktop = isTauri();
	const effectiveAudioSource: LyricImportAudioSource =
		!isDesktop && lyricImportAudioSource === "ytdlp"
			? "dm"
			: lyricImportAudioSource;
	const displayAudioSource: LyricImportAudioSource =
		effectiveAudioSource === "builtin" ? "all" : effectiveAudioSource;
	const [enableUpcomingWordHighlight, setEnableUpcomingWordHighlight] = useAtom(
		enableUpcomingWordHighlightAtom,
	);
	const [upcomingWordHighlightThreshold, setUpcomingWordHighlightThreshold] =
		useAtom(upcomingWordHighlightThresholdAtom);
	const [upcomingWordHighlightColor, setUpcomingWordHighlightColor] = useAtom(
		upcomingWordHighlightColorAtom,
	);
	const [syncTimeOffset, setSyncTimeOffset] = useAtom(syncTimeOffsetAtom);
	const [syncCommitOffset, setSyncCommitOffset] = useAtom(syncCommitOffsetAtom);
	const [keepPlayingWordInView, setKeepPlayingWordInView] = useAtom(
		keepPlayingWordInViewAtom,
	);
	const [highlightUnsyncedWordsInEditor, setHighlightUnsyncedWordsInEditor] =
		useAtom(highlightUnsyncedWordsInEditorAtom);
	const [autoSegmentOnLineSync, setAutoSegmentOnLineSync] = useAtom(
		autoSegmentOnLineSyncAtom,
	);
	const [autoSegmentSyncMode, setAutoSegmentSyncMode] = useAtom(
		autoSegmentSyncModeAtom,
	);
	const [clickSyncedWordToSeek, setClickSyncedWordToSeek] = useAtom(
		clickSyncedWordToSeekAtom,
	);
	const [ignoreListText, setIgnoreListText] = useAtom(
		segmentationIgnoreListTextAtom,
	);

	const [compactBGInSync, setCompactBGInSync] = useAtom(compactBGInSyncAtom);
	const [normalizeApostrophesOnImport, setNormalizeApostrophesOnImport] =
		useAtom(normalizeApostrophesOnImportAtom);
	const [normalizeCyrillicEsOnImport, setNormalizeCyrillicEsOnImport] = useAtom(
		normalizeCyrillicEsOnImportAtom,
	);
	const [allowConsecutiveBackgroundLines, setAllowConsecutiveBackgroundLines] =
		useAtom(allowConsecutiveBackgroundLinesAtom);
	const [openSpotMatchAfterSave, setOpenSpotMatchAfterSave] = useAtom(
		openSpotMatchAfterSaveAtom,
	);
	const [geniusCategorizationEnabled, setGeniusCategorizationEnabled] = useAtom(
		geniusCategorizationEnabledAtom,
	);
	const [wrapLyricLines, setWrapLyricLines] = useAtom(wrapLyricLinesAtom);
	const [checklistShowUploadedToDb, setChecklistShowUploadedToDb] = useAtom(
		checklistShowUploadedToDbAtom,
	);
	const [checklistShowPlayStats, setChecklistShowPlayStats] = useAtom(
		checklistShowPlayStatsAtom,
	);
	const [checklistShowWordLineCount, setChecklistShowWordLineCount] = useAtom(
		checklistShowWordLineCountAtom,
	);
	const [showReviewInEmptyState, setShowReviewInEmptyState] = useAtom(
		showReviewInEmptyStateAtom,
	);

	const { t, i18n } = useTranslation();
	const currentLanguage = i18n.resolvedLanguage || i18n.language;

	const getLanguageName = (code: string) => {
		if (code === "lolcat") return "Lolcat";
		try {
			interface DisplayNamesLike {
				new (
					locales: string | string[],
					options: { type: string },
				): {
					of: (code: string) => string | undefined;
				};
			}
			const DN: DisplayNamesLike | undefined = (
				Intl as unknown as {
					DisplayNames?: DisplayNamesLike;
				}
			).DisplayNames;
			if (DN) {
				const nativeDn = new DN([code], { type: "language" });
				const nativeName = nativeDn.of(code) || code;
				// Capitalize first letter (e.g., français -> Français)
				return nativeName.charAt(0).toUpperCase() + nativeName.slice(1);
			}
		} catch {
			// ignore errors and fallback
		}
		return code;
	};

	const showGeneralSection =
		(section === "general" || section === "all") &&
		(shouldShow("general-language") ||
			shouldShow("general-layout") ||
			shouldShow("general-scale") ||
			shouldShow("general-checklist") ||
			shouldShow("general-checklist-play-stats") ||
			shouldShow("general-checklist-word-count"));

	const showEditorDisplaySection =
		(section === "editor" || section === "all") &&
		(shouldShow("editor-word-wrap") ||
			shouldShow("editor-compact-bg") ||
			shouldShow("editor-consecutive-bg") ||
			shouldShow("editor-auto-split-trailing-space") ||
			shouldShow("editor-genius-header") ||
			shouldShow("editor-show-review-empty"));

	const showEditorTimingSection =
		(section === "editor" || section === "all") &&
		(shouldShow("editor-sync-judge") ||
			shouldShow("editor-sync-offset") ||
			shouldShow("editor-commit-offset") ||
			shouldShow("editor-smart-first-word") ||
			shouldShow("editor-smart-word-anywhere") ||
			shouldShow("editor-smart-last-word") ||
			shouldShow("editor-split-occupied-word") ||
			shouldShow("editor-auto-segment") ||
			shouldShow("editor-never-split-words"));

	const showEditorVisualSection =
		(section === "editor" || section === "all") &&
		(shouldShow("editor-unsynced-highlight") ||
			shouldShow("editor-upcoming-highlight") ||
			shouldShow("editor-auto-scroll") ||
			shouldShow("editor-click-word-seek"));

	const showFilesImportSection =
		(section === "files" || section === "all") &&
		(shouldShow("files-apostrophe") ||
			shouldShow("files-cyrillic-es") ||
			shouldShow("files-spotmatch-save"));

	const showAudioSection =
		(section === "audio" || section === "all") &&
		(shouldShow("audio-volume") ||
			shouldShow("audio-playback-rate") ||
			shouldShow("audio-latency"));

	const showFilesStorageSection =
		(section === "files" || section === "all") &&
		(shouldShow("files-autosave") ||
			shouldShow("files-cloud-audio") ||
			shouldShow("files-download-audio"));

	if (
		!showGeneralSection &&
		!showEditorDisplaySection &&
		!showEditorTimingSection &&
		!showEditorVisualSection &&
		!showFilesImportSection &&
		!showAudioSection &&
		!showFilesStorageSection
	) {
		return null;
	}

	return (
		<Flex direction="column" gap="4">
			{showGeneralSection && (
				<Flex direction="column" gap="3">
					{(shouldShow("general-language") ||
						shouldShow("general-scale") ||
						shouldShow("general-layout")) && (
						<Flex
							direction="column"
							gap="2"
							data-section-id="general-interface"
						>
							<Heading size="4">
								{t("settings.group.interface", "Interface & Workspace")}
							</Heading>
							{shouldShow("general-language") && (
								<Card data-setting-id="general-language">
									<Flex gap="3" align="center">
										<LocalLanguage24Regular />
										<Box flexGrow="1">
											<Flex align="center" justify="between" gap="4">
												<Flex direction="column" gap="1">
													<Text>
														{t(
															"settings.common.language",
															"Interface Language",
														)}
													</Text>
													<Text size="1" color="gray">
														{t(
															"settings.common.languageDesc",
															"Select the language for the interface",
														)}
													</Text>
												</Flex>

												<Flex direction="column" gap="2" align="end">
													<Select.Root
														value={currentLanguage}
														onValueChange={(lng) => {
															i18n.changeLanguage(lng).then(() => {
																localStorage.setItem("language", lng);
																if (typeof document !== "undefined") {
																	document.documentElement.lang = lng;
																}
															});
														}}
													>
														<Select.Trigger />
														<Select.Content>
															{languageOptions.map((code) => (
																<Select.Item key={code} value={code}>
																	{getLanguageName(code)}
																</Select.Item>
															))}
														</Select.Content>
													</Select.Root>
												</Flex>
											</Flex>
										</Box>
									</Flex>
								</Card>
							)}

							{shouldShow("general-scale") && <UIScaleSetting />}

							{shouldShow("general-layout") && (
								<Card data-setting-id="general-layout">
									<Flex gap="3" align="center">
										<ContentView24Regular />
										<Box flexGrow="1">
											<Flex align="center" justify="between" gap="4">
												<Flex direction="column" gap="1">
													<Text>
														{t(
															"settings.common.layoutMode",
															"Editor Workflow Mode",
														)}
													</Text>
													<Text size="1" color="gray">
														{t(
															"settings.common.layoutModeDesc.line1",
															"Simple layout meets the basic needs of most users",
														)}
														<br />
														{t(
															"settings.common.layoutModeDesc.line2",
															"If you require higher syncing efficiency, consider switching to advanced mode",
														)}
													</Text>
												</Flex>

												<Select.Root
													value={layoutMode}
													onValueChange={(v) => setLayoutMode(v as LayoutMode)}
												>
													<Select.Trigger />
													<Select.Content>
														<Select.Item value={LayoutMode.Simple}>
															{t(
																"settings.common.layoutModeOptions.simple",
																"Simple Mode",
															)}
														</Select.Item>
														<Select.Item value={LayoutMode.Advance}>
															{t(
																"settings.common.layoutModeOptions.advance",
																"Advanced Mode",
															)}
														</Select.Item>
													</Select.Content>
												</Select.Root>
											</Flex>
										</Box>
									</Flex>
								</Card>
							)}
						</Flex>
					)}

					{(shouldShow("general-checklist") ||
						shouldShow("general-checklist-play-stats") ||
						shouldShow("general-checklist-word-count")) && (
						<Flex
							direction="column"
							gap="2"
							data-section-id="general-checklist"
						>
							<Heading size="4">
								{t("settings.group.checklist", "TTML Checklist")}
							</Heading>

							{shouldShow("general-checklist") && (
								<Card data-setting-id="general-checklist">
									<Text as="label">
										<Flex gap="3" align="center">
											<Database24Regular />
											<Box flexGrow="1">
												<Flex gap="2" align="center" justify="between">
													<Flex direction="column" gap="1">
														<Text>
															{t(
																"settings.common.checklist.showUploadedToDb",
																"Show 'Mark as uploaded to database' button",
															)}
														</Text>
														<Text size="1" color="gray">
															{t(
																"settings.common.checklist.showUploadedToDbDesc",
																"Displays a button on each checklist item to track whether the song has been uploaded to the database.",
															)}
														</Text>
													</Flex>
													<Switch
														checked={checklistShowUploadedToDb}
														onCheckedChange={setChecklistShowUploadedToDb}
													/>
												</Flex>
											</Box>
										</Flex>
									</Text>
								</Card>
							)}

							{shouldShow("general-checklist-play-stats") && (
								<Card data-setting-id="general-checklist-play-stats">
									<Text as="label">
										<Flex gap="3" align="center">
											<TopSpeed24Regular />
											<Box flexGrow="1">
												<Flex gap="2" align="center" justify="between">
													<Flex direction="column" gap="1">
														<Text>
															{t(
																"settings.common.checklist.showPlayStats",
																"Show Spotify play stats",
															)}
														</Text>
														<Text size="1" color="gray">
															{t(
																"settings.common.checklist.showPlayStatsDesc",
																"Displays each track's Spotify lifetime play count on its checklist card.",
															)}
														</Text>
													</Flex>
													<Switch
														checked={checklistShowPlayStats}
														onCheckedChange={setChecklistShowPlayStats}
													/>
												</Flex>
											</Box>
										</Flex>
									</Text>
								</Card>
							)}

							{shouldShow("general-checklist-word-count") && (
								<Card data-setting-id="general-checklist-word-count">
									<Text as="label">
										<Flex gap="3" align="center">
											<Keyboard12324Regular />
											<Box flexGrow="1">
												<Flex gap="2" align="center" justify="between">
													<Flex direction="column" gap="1">
														<Text>
															{t(
																"settings.common.checklist.showWordLineCount",
																"Show word & line count",
															)}
														</Text>
														<Text size="1" color="gray">
															{t(
																"settings.common.checklist.showWordLineCountDesc",
																"Displays the lyric line and word count on checklist items linked to cloud saves, Genius, or the active project.",
															)}
														</Text>
													</Flex>
													<Switch
														checked={checklistShowWordLineCount}
														onCheckedChange={setChecklistShowWordLineCount}
													/>
												</Flex>
											</Box>
										</Flex>
									</Text>
								</Card>
							)}
						</Flex>
					)}
				</Flex>
			)}

			{showEditorDisplaySection && (
				<Flex direction="column" gap="2" data-section-id="editor-display">
					<Heading size="4">
						{t("settings.group.editorDisplay", "Editing & Display")}
					</Heading>

					{shouldShow("editor-word-wrap") && (
						<Card data-setting-id="editor-word-wrap">
							<Text as="label">
								<Flex gap="3" align="center">
									<TextWrap24Regular />
									<Box flexGrow="1">
										<Flex gap="2" align="center" justify="between">
											<Flex direction="column" gap="1">
												<Text>
													{t(
														"settings.common.wrapLyricLines",
														"Wrap Long Lyric Lines",
													)}
												</Text>
												<Text size="1" color="gray">
													{t(
														"settings.common.wrapLyricLinesDesc",
														"Wrap lyrics to the next line when they exceed the editor width instead of scrolling horizontally.",
													)}
												</Text>
											</Flex>
											<Switch
												checked={wrapLyricLines}
												onCheckedChange={setWrapLyricLines}
											/>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}

					{shouldShow("editor-compact-bg") && (
						<Card data-setting-id="editor-compact-bg">
							<Text as="label">
								<Flex gap="3" align="center">
									<VideoBackgroundEffect24Regular />
									<Box flexGrow="1">
										<Flex gap="2" align="center" justify="between">
											<Flex direction="column" gap="1">
												<Text>
													{t(
														"settings.common.compactBGInSync",
														"Compact Background Vocals (Sync Mode)",
													)}
												</Text>
												<Text size="1" color="gray">
													{t(
														"settings.common.compactBGInSyncDesc",
														"Automatically compress vertical space for background vocal lines during synchronization.",
													)}
												</Text>
											</Flex>
											<Switch
												checked={compactBGInSync}
												onCheckedChange={setCompactBGInSync}
											/>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}

					{shouldShow("editor-consecutive-bg") && (
						<Card data-setting-id="editor-consecutive-bg">
							<Text as="label">
								<Flex gap="3" align="center">
									<Stack24Regular />
									<Box flexGrow="1">
										<Flex direction="column" gap="1">
											<Flex align="center" justify="between" gap="4">
												<Text>
													{t(
														"settings.common.allowConsecutiveBackgroundLines",
														"Allow consecutive and standalone background vocals",
													)}
												</Text>
												<Switch
													checked={allowConsecutiveBackgroundLines}
													onCheckedChange={setAllowConsecutiveBackgroundLines}
												/>
											</Flex>
											<Text size="1" color="gray">
												{t(
													"settings.common.allowConsecutiveBackgroundLinesDesc",
													"Export consecutive background vocals together and preserve standalone background vocals for Spicy Lyrics compatibility. Other players may not support this structure.",
												)}
											</Text>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}

					{shouldShow("editor-auto-split-trailing-space") && (
						<Card data-setting-id="editor-auto-split-trailing-space">
							<Text as="label">
								<Flex gap="3" align="center">
									<Cut24Regular />
									<Box flexGrow="1">
										<Flex gap="2" align="center" justify="between">
											<Flex direction="column" gap="1">
												<Text>
													{t(
														"settings.common.autoSplitTrailingSpace",
														"Split Trailing Space on Input",
													)}
												</Text>
												<Text size="1" color="gray">
													{t(
														"settings.common.autoSplitTrailingSpaceDesc",
														"Automatically split a trailing space into a dedicated space capsule when editing or typing words.",
													)}
												</Text>
											</Flex>
											<Switch
												checked={autoSplitTrailingSpaceOnInput}
												onCheckedChange={setAutoSplitTrailingSpaceOnInput}
											/>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}

					{shouldShow("editor-genius-header") && (
						<Card data-setting-id="editor-genius-header">
							<Text as="label">
								<Flex gap="3" align="center">
									<ContentView24Regular />
									<Box flexGrow="1">
										<Flex gap="2" align="center" justify="between">
											<Flex direction="column" gap="1">
												<Text>
													{t(
														"settings.common.geniusCategorization",
														"Genius Header Categorization",
													)}
												</Text>
												<Text size="1" color="gray">
													{t(
														"settings.common.geniusCategorizationDesc",
														"Detect, categorize, navigate, and edit song section headers.",
													)}
												</Text>
											</Flex>
											<Switch
												checked={geniusCategorizationEnabled}
												onCheckedChange={setGeniusCategorizationEnabled}
											/>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}

					{shouldShow("editor-show-review-empty") && (
						<Card data-setting-id="editor-show-review-empty">
							<Text as="label">
								<Flex gap="3" align="center">
									<Flag24Regular />
									<Box flexGrow="1">
										<Flex gap="2" align="center" justify="between">
											<Flex direction="column" gap="1">
												<Text>
													{t(
														"settings.editor.showReviewInEmptyState",
														"Show 'Review TTML' button when no lyrics",
													)}
												</Text>
												<Text size="1" color="gray">
													{t(
														"settings.editor.showReviewInEmptyStateDesc",
														"Display the Review TTML shortcut button on the empty editor screen when no lyrics are loaded.",
													)}
												</Text>
											</Flex>
											<Switch
												checked={showReviewInEmptyState}
												onCheckedChange={setShowReviewInEmptyState}
											/>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}
				</Flex>
			)}

			{showEditorTimingSection && (
				<Flex direction="column" gap="2" data-section-id="editor-syncing">
					<Heading size="4">
						{t("settings.group.timing", "Syncing Mechanics")}
					</Heading>

					{shouldShow("editor-sync-judge") && (
						<Card data-setting-id="editor-sync-judge">
							<Flex gap="3" align="center">
								<Timer24Regular />
								<Box flexGrow="1">
									<Flex align="center" justify="between" gap="4">
										<Flex direction="column" gap="1">
											<Text>
												{t(
													"settings.common.syncJudgeMode",
													"Sync Timestamp Judgment Mode",
												)}
											</Text>
											<Text size="1" color="gray">
												{t(
													"settings.common.syncJudgeModeDesc",
													'Set the sync timestamp judgment mode, default is "First Key Down Time".',
												)}
											</Text>
										</Flex>

										<Select.Root
											value={syncJudgeMode}
											onValueChange={(v) =>
												setSyncJudgeMode(v as SyncJudgeMode)
											}
										>
											<Select.Trigger />
											<Select.Content>
												<Select.Item value={SyncJudgeMode.FirstKeyDownTime}>
													{t(
														"settings.common.syncJudgeModeOptions.firstKeyDown",
														"First Key Down Time",
													)}
												</Select.Item>
												<Select.Item value={SyncJudgeMode.LastKeyUpTime}>
													{t(
														"settings.common.syncJudgeModeOptions.lastKeyUp",
														"Last Key Up Time",
													)}
												</Select.Item>
												<Select.Item value={SyncJudgeMode.MiddleKeyTime}>
													{t(
														"settings.common.syncJudgeModeOptions.middleKey",
														"Average of Key Down and Key Up Time",
													)}
												</Select.Item>
												<Select.Item
													value={SyncJudgeMode.FirstKeyDownTimeLegacy}
												>
													{t(
														"settings.common.syncJudgeModeOptions.firstKeyDownLegacy",
														"First Key Down Time (Legacy)",
													)}
												</Select.Item>
											</Select.Content>
										</Select.Root>
									</Flex>
								</Box>
							</Flex>
						</Card>
					)}

					{shouldShow("editor-sync-offset") && (
						<Card data-setting-id="editor-sync-offset">
							<Flex gap="3" align="center">
								<Timer24Regular />
								<Box flexGrow="1">
									<Flex align="center" justify="between" gap="4">
										<Flex direction="column" gap="1">
											<Text>
												{t(
													"settings.common.syncTimeOffset",
													"Global Sync Time Offset (ms)",
												)}
											</Text>
											<Text size="1" color="gray">
												{t(
													"settings.common.syncTimeOffsetDesc",
													"Adjust all sync timestamps by this amount to compensate for audio latency.",
												)}
											</Text>
										</Flex>
										<TextField.Root
											type="number"
											value={syncTimeOffset}
											onChange={(e) =>
												setSyncTimeOffset(
													Number.parseInt(e.target.value, 10) || 0,
												)
											}
										/>
									</Flex>
								</Box>
							</Flex>
						</Card>
					)}

					{shouldShow("editor-commit-offset") && (
						<Card data-setting-id="editor-commit-offset">
							<Flex gap="3" align="center">
								<Timer24Regular />
								<Box flexGrow="1">
									<Flex align="center" justify="between" gap="4">
										<Flex direction="column" gap="1">
											<Text>
												{t(
													"settings.common.syncCommitOffset",
													"Commit Input Offset (ms)",
												)}
											</Text>
											<Text size="1" color="gray">
												{t(
													"settings.common.syncCommitOffsetDesc",
													"Specific offset for the 'Commit' action to fix delayed audio issues.",
												)}
											</Text>
										</Flex>
										<TextField.Root
											type="number"
											value={syncCommitOffset}
											onChange={(e) =>
												setSyncCommitOffset(
													Number.parseInt(e.target.value, 10) || 0,
												)
											}
										/>
									</Flex>
								</Box>
							</Flex>
						</Card>
					)}

					{shouldShow("editor-smart-first-word") && (
						<Card data-setting-id="editor-smart-first-word">
							<Text as="label">
								<Flex gap="3" align="center">
									<PaddingLeft24Regular />
									<Box flexGrow="1">
										<Flex gap="2" align="center" justify="between">
											<Flex direction="column" gap="1">
												<Text>
													{t(
														"settings.common.smartFirstWord",
														"Smart First Word",
													)}
												</Text>
												<Text size="1" color="gray">
													{t(
														"settings.common.smartFirstWordDesc",
														"When syncing the first syllable of a line, pressing the Start trigger records its start time but not its end time.",
													)}
												</Text>
											</Flex>
											<Switch
												checked={smartFirstWord}
												onCheckedChange={setSmartFirstWord}
											/>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}

					{shouldShow("editor-smart-word-anywhere") && (
						<Card data-setting-id="editor-smart-word-anywhere">
							<Text as="label">
								<Flex gap="3" align="center">
									<Sparkle24Regular />
									<Box flexGrow="1">
										<Flex gap="2" align="center" justify="between">
											<Flex direction="column" gap="1">
												<Text>
													{t(
														"settings.common.smartWordAnywhere",
														"Smart Word (Any Word)",
													)}
												</Text>
												<Text size="1" color="gray">
													{t(
														"settings.common.smartWordAnywhereDesc",
														"When syncing any word without a start time, pressing the Next key (G) acts as the Start key (F) to set its start time instead of immediately ending it.",
													)}
												</Text>
											</Flex>
											<Switch
												checked={smartWordAnywhere}
												onCheckedChange={setSmartWordAnywhere}
											/>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}

					{shouldShow("editor-smart-last-word") && (
						<Card data-setting-id="editor-smart-last-word">
							<Text as="label">
								<Flex gap="3" align="center">
									<PaddingRight24Regular />
									<Box flexGrow="1">
										<Flex gap="2" align="center" justify="between">
											<Flex direction="column" gap="1">
												<Text>
													{t(
														"settings.common.smartLastWord",
														"Smart Last Word",
													)}
												</Text>
												<Text size="1" color="gray">
													{t(
														"settings.common.smartLastWordDesc",
														"When syncing the last syllable of a line, pressing the End trigger records its end time without starting the next syllable.",
													)}
												</Text>
											</Flex>
											<Switch
												checked={smartLastWord}
												onCheckedChange={setSmartLastWord}
											/>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}

					{shouldShow("editor-split-occupied-word") && (
						<Card data-setting-id="editor-split-occupied-word">
							<Text as="label">
								<Flex gap="3" align="center">
									<Cut24Regular />
									<Box flexGrow="1">
										<Flex gap="2" align="center" justify="between">
											<Flex direction="column" gap="1">
												<Text>
													{t(
														"settings.common.splitOccupiedWordAtPlayhead",
														"Split Word at Playhead on Sync",
													)}
												</Text>
												<Text size="1" color="gray">
													{t(
														"settings.common.splitOccupiedWordAtPlayheadDesc",
														"When pressing the Sync Next trigger (G) while the playhead is inside a timed word, update that word's end time to the playhead and start the next word there to prevent timing errors.",
													)}
												</Text>
											</Flex>
											<Switch
												checked={splitOccupiedWordAtPlayhead}
												onCheckedChange={setSplitOccupiedWordAtPlayhead}
											/>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}

					{shouldShow("editor-auto-segment") && (
						<Card data-setting-id="editor-auto-segment">
							<Flex direction="column" gap="3">
								<Flex gap="3" align="center">
									<Cut24Regular />
									<Box flexGrow="1">
										<Flex gap="2" align="center" justify="between">
											<Flex direction="column" gap="1">
												<Text>
													{t(
														"settings.common.autoSegmentOnSync",
														"Auto-Segment Single-Word Lines on Timing",
													)}
												</Text>
												<Text size="1" color="gray">
													{t(
														"settings.common.autoSegmentOnSyncDesc",
														"When timing a line that contains only a single word box, automatically split it into words or syllables and distribute the timestamps.",
													)}
												</Text>
											</Flex>
											<Switch
												checked={autoSegmentOnLineSync}
												onCheckedChange={setAutoSegmentOnLineSync}
											/>
										</Flex>
									</Box>
								</Flex>

								{autoSegmentOnLineSync && (
									<Flex
										direction="column"
										gap="2"
										pl="6"
										style={{
											borderTop: "1px solid var(--gray-a4)",
											paddingTop: "8px",
										}}
									>
										<Flex align="center" justify="between" gap="4">
											<Flex direction="column" gap="1">
												<Text size="2">
													{t("settings.common.autoSegmentMode", "Split Type")}
												</Text>
												<Text size="1" color="gray">
													{t(
														"settings.common.autoSegmentModeDesc",
														"Choose whether to split into whole words or syllables.",
													)}
												</Text>
											</Flex>
											<SegmentedControl.Root
												value={autoSegmentSyncMode}
												onValueChange={(v) =>
													setAutoSegmentSyncMode(v as AutoSegmentSyncMode)
												}
												size="1"
											>
												<SegmentedControl.Item value="word">
													{t("settings.common.autoSegmentModeWord", "By Word")}
												</SegmentedControl.Item>
												<SegmentedControl.Item value="syllable">
													{t(
														"settings.common.autoSegmentModeSyllable",
														"By Syllable",
													)}
												</SegmentedControl.Item>
											</SegmentedControl.Root>
										</Flex>
									</Flex>
								)}
							</Flex>
						</Card>
					)}

					{shouldShow("editor-never-split-words") && (
						<Card data-setting-id="editor-never-split-words">
							<Flex direction="column" gap="3">
								<Flex gap="3" align="start">
									<TextWrap24Regular style={{ marginTop: 2, flexShrink: 0 }} />
									<Box flexGrow="1">
										<Flex direction="column" gap="1">
											<Text weight="medium">
												{t(
													"settings.common.neverSplitWords",
													"Words to Never Split",
												)}
											</Text>
											<Text size="1" color="gray">
												{t(
													"settings.common.neverSplitWordsDesc",
													"Words listed here will never be split into syllables or segments across all songs in the app. Separate words with newlines or commas.",
												)}
											</Text>
											<Box mt="2">
												<TextArea
													placeholder={t(
														"settings.common.neverSplitWordsPlaceholder",
														"e.g. baby, forever, superman (one word per line or comma-separated)",
													)}
													value={ignoreListText}
													onChange={(e) => setIgnoreListText(e.target.value)}
													style={{ minHeight: 90, resize: "vertical" }}
												/>
											</Box>
										</Flex>
									</Box>
								</Flex>
							</Flex>
						</Card>
					)}
				</Flex>
			)}

			{showEditorVisualSection && (
				<Flex direction="column" gap="2" data-section-id="editor-cues">
					<Heading size="4">
						{t("settings.group.visualCues", "Visual Cues & Navigation")}
					</Heading>

					{shouldShow("editor-unsynced-highlight") && (
						<Card data-setting-id="editor-unsynced-highlight">
							<Text as="label">
								<Flex gap="3" align="center">
									<ContentView24Regular />
									<Box flexGrow="1">
										<Flex gap="2" align="center" justify="between">
											<Flex direction="column" gap="1">
												<Text>
													{t(
														"settings.common.highlightUnsyncedWordsInEditor",
														"Highlight Unsynced Words in Red",
													)}
												</Text>
												<Text size="1" color="gray">
													{t(
														"settings.common.highlightUnsyncedWordsInEditorDesc",
														"Displays non-synced words with a red tint in the editor and time tabs, matching the preview display.",
													)}
												</Text>
											</Flex>
											<Switch
												checked={highlightUnsyncedWordsInEditor}
												onCheckedChange={setHighlightUnsyncedWordsInEditor}
											/>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}

					{shouldShow("editor-upcoming-highlight") && (
						<Card data-setting-id="editor-upcoming-highlight">
							<Flex direction="column" gap="3">
								<Text as="label">
									<Flex gap="3" align="center">
										<Timer24Regular />
										<Box flexGrow="1">
											<Flex gap="2" align="center" justify="between">
												<Flex direction="column" gap="1">
													<Text>
														{t(
															"settings.common.enableUpcomingWordHighlight",
															"Enable Upcoming Word Pre-Highlight",
														)}
													</Text>
													<Text size="1" color="gray">
														{t(
															"settings.common.enableUpcomingWordHighlightDesc",
															"Fades in a highlight color shortly before a word plays during Sync mode to improve precision.",
														)}
													</Text>
												</Flex>
												<Switch
													checked={enableUpcomingWordHighlight}
													onCheckedChange={setEnableUpcomingWordHighlight}
												/>
											</Flex>
										</Box>
									</Flex>
								</Text>
								{enableUpcomingWordHighlight && (
									<Flex
										gap="4"
										wrap="wrap"
										pl="6"
										pt="2"
										style={{ borderTop: "1px solid var(--gray-a4)" }}
									>
										<Flex
											direction="column"
											gap="1"
											style={{ flex: 1, minWidth: 160 }}
										>
											<Text size="1" color="gray" weight="medium">
												{t(
													"settings.common.upcomingWordHighlightThreshold",
													"Pre-Highlight Time Threshold (ms)",
												)}
											</Text>
											<TextField.Root
												type="number"
												value={upcomingWordHighlightThreshold}
												onChange={(e) =>
													setUpcomingWordHighlightThreshold(
														Math.max(
															0,
															Number.parseInt(e.target.value, 10) || 0,
														),
													)
												}
											/>
										</Flex>
										<Flex
											direction="column"
											gap="1"
											style={{ flex: 1, minWidth: 160 }}
										>
											<Text size="1" color="gray" weight="medium">
												{t(
													"settings.common.upcomingWordHighlightColor",
													"Highlight Color (CSS Value)",
												)}
											</Text>
											<TextField.Root
												value={upcomingWordHighlightColor}
												onChange={(e) =>
													setUpcomingWordHighlightColor(e.target.value)
												}
											/>
										</Flex>
									</Flex>
								)}
							</Flex>
						</Card>
					)}

					{shouldShow("editor-auto-scroll") && (
						<Card data-setting-id="editor-auto-scroll">
							<Text as="label">
								<Flex gap="3" align="center">
									<ContentView24Regular />
									<Box flexGrow="1">
										<Flex gap="2" align="center" justify="between">
											<Flex direction="column" gap="1">
												<Text>
													{t(
														"settings.common.keepPlayingWordInView",
														"Always Keep Playing Word in View",
													)}
												</Text>
												<Text size="1" color="gray">
													{t(
														"settings.common.keepPlayingWordInViewDesc",
														"Automatically scrolls the lyric editor during playback to keep the active line and playing word visible.",
													)}
												</Text>
											</Flex>
											<Switch
												checked={keepPlayingWordInView}
												onCheckedChange={setKeepPlayingWordInView}
											/>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}

					{shouldShow("editor-click-word-seek") && (
						<Card data-setting-id="editor-click-word-seek">
							<Text as="label">
								<Flex gap="3" align="center">
									<TopSpeed24Regular />
									<Box flexGrow="1">
										<Flex gap="2" align="center" justify="between">
											<Flex direction="column" gap="1">
												<Text>
													{t(
														"settings.common.clickSyncedWordToSeek",
														"Click synced word to jump",
													)}
												</Text>
												<Text size="1" color="gray">
													{t(
														"settings.common.clickSyncedWordToSeekDesc",
														"In Time mode, clicking an already-synced word outside the visible spectrogram (or when hidden) jumps playback and the spectrogram to that word.",
													)}
												</Text>
											</Flex>
											<Switch
												checked={clickSyncedWordToSeek}
												onCheckedChange={setClickSyncedWordToSeek}
											/>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}
				</Flex>
			)}

			{showFilesImportSection && (
				<Flex direction="column" gap="2" data-section-id="files-import">
					<Heading size="4">
						{t("settings.group.import", "Import & Export")}
					</Heading>

					{shouldShow("files-apostrophe") && (
						<Card data-setting-id="files-apostrophe">
							<Text as="label">
								<Flex gap="3" align="center">
									<ContentView24Regular />
									<Box flexGrow="1">
										<Flex direction="column" gap="1">
											<Flex align="center" justify="between" gap="4">
												<Text>
													{t(
														"settings.common.normalizeApostrophesOnImport",
														"Normalize apostrophes",
													)}
												</Text>
												<Switch
													checked={normalizeApostrophesOnImport}
													onCheckedChange={setNormalizeApostrophesOnImport}
												/>
											</Flex>
											<Text size="1" color="gray">
												{t(
													"settings.common.normalizeApostrophesOnImportDesc",
													"Convert curly and other apostrophe-like characters during import and export.",
												)}
											</Text>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}

					{shouldShow("files-cyrillic-es") && (
						<Card data-setting-id="files-cyrillic-es">
							<Text as="label">
								<Flex gap="3" align="center">
									<ContentView24Regular />
									<Box flexGrow="1">
										<Flex direction="column" gap="1">
											<Flex align="center" justify="between" gap="4">
												<Text>
													{t(
														"settings.common.normalizeCyrillicEsOnImport",
														"Fix isolated Cyrillic Е/е in Latin words",
													)}
												</Text>
												<Switch
													checked={normalizeCyrillicEsOnImport}
													onCheckedChange={setNormalizeCyrillicEsOnImport}
												/>
											</Flex>
											<Text size="1" color="gray">
												{t(
													"settings.common.normalizeCyrillicEsOnImportDesc",
													"Correct hidden Cyrillic lookalikes in Latin words during import and export.",
												)}
											</Text>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}

					{shouldShow("files-spotmatch-save") && (
						<Card data-setting-id="files-spotmatch-save">
							<Text as="label">
								<Flex gap="3" align="center">
									<Sparkle24Regular />
									<Box flexGrow="1">
										<Flex direction="column" gap="1">
											<Flex align="center" justify="between" gap="4">
												<Text>
													{t(
														"settings.common.openSpotMatchAfterSave",
														"Open SpotMatch after saving",
													)}
												</Text>
												<Switch
													checked={openSpotMatchAfterSave}
													onCheckedChange={setOpenSpotMatchAfterSave}
												/>
											</Flex>
											<Text size="1" color="gray">
												{t(
													"settings.common.openSpotMatchAfterSaveDesc",
													"Automatically open the SpotMatch track finder after saving a TTML file with Ctrl+S or Cmd+S.",
												)}
											</Text>
										</Flex>
									</Box>
								</Flex>
							</Text>
						</Card>
					)}
				</Flex>
			)}

			{showAudioSection && (
				<Flex direction="column" gap="2" data-section-id="audio-playback">
					<Heading size="4">
						{t("settings.group.playback", "Playback & Calibration")}
					</Heading>

					{shouldShow("audio-volume") && (
						<Card data-setting-id="audio-volume">
							<Flex gap="3" align="center">
								<Speaker224Regular />
								<Box flexGrow="1">
									<Flex direction="column" gap="2" align="start">
										<Flex
											align="center"
											justify="between"
											style={{ alignSelf: "stretch" }}
										>
											<Text>{t("settings.common.volume", "Music Volume")}</Text>
											<Text wrap="nowrap" color="gray" size="1">
												{(volume * 100).toFixed()}%
											</Text>
										</Flex>
										<Slider
											min={0}
											max={1}
											defaultValue={[volume]}
											step={0.01}
											onValueChange={(v) => setVolume(v[0])}
										/>
									</Flex>
								</Box>
							</Flex>
						</Card>
					)}

					{shouldShow("audio-playback-rate") && (
						<Card data-setting-id="audio-playback-rate">
							<Flex gap="3" align="center">
								<TopSpeed24Regular />
								<Box flexGrow="1">
									<Flex direction="column" gap="2" align="start">
										<Flex
											align="center"
											justify="between"
											style={{ alignSelf: "stretch" }}
										>
											<Text>
												{t("settings.common.playbackRate", "Playback Speed")}
											</Text>
											<Text wrap="nowrap" color="gray" size="1">
												{playbackRate.toFixed(2)}x
											</Text>
										</Flex>
										<Slider
											min={0.1}
											max={2}
											defaultValue={[playbackRate]}
											step={0.05}
											onValueChange={(v) => setPlaybackRate(v[0])}
										/>
									</Flex>
								</Box>
							</Flex>
						</Card>
					)}
					{shouldShow("audio-latency") && (
						<Card data-setting-id="audio-latency">
							<Flex gap="3" align="center" justify="between">
								<Flex gap="3" align="center">
									<Timer24Regular />
									<Flex direction="column" gap="1">
										<Text>
											{t("latencyTestDialog.title", "Audio Latency Test")}
										</Text>
										<Text size="1" color="gray">
											{t(
												"settingsDialog.latencyTestDesc",
												"Calibrate keyboard input delay and timing offset with real-time audio beeps.",
											)}
										</Text>
									</Flex>
								</Flex>
								<Button
									size="1"
									variant="soft"
									onClick={() => setLatencyDialogOpen(true)}
								>
									{t("settings.latency.openTest", "Start Calibration")}
								</Button>
							</Flex>
						</Card>
					)}
				</Flex>
			)}

			{showFilesStorageSection && (
				<Flex direction="column" gap="3">
					{shouldShow("files-autosave") && (
						<Flex direction="column" gap="2" data-section-id="files-autosave">
							<Heading size="4">
								{t("settings.group.autosave", "Auto Save")}
							</Heading>

							<Card data-setting-id="files-autosave">
								<Text as="label">
									<Flex gap="3" align="center">
										<Save24Regular />
										<Box flexGrow="1">
											<Flex gap="2" align="center" justify="between">
												<Text>
													{t(
														"settings.common.autosave.enable",
														"Enable Auto Save",
													)}
												</Text>
												<Switch
													checked={autosaveEnabled}
													onCheckedChange={setAutosaveEnabled}
												/>
											</Flex>
										</Box>
									</Flex>
								</Text>
							</Card>

							<Card>
								<Flex gap="3" align="center">
									<History24Regular />
									<Box flexGrow="1">
										<Flex direction="column" gap="2" align="start">
											<Flex
												align="center"
												justify="between"
												style={{ alignSelf: "stretch" }}
											>
												<Text>
													{t(
														"settings.common.autosave.interval",
														"Save Interval",
													)}
												</Text>
												<Text wrap="nowrap" color="gray" size="1">
													{autosaveInterval} {t("time.minutes", "min")}
												</Text>
											</Flex>
											<Slider
												min={1}
												max={60}
												disabled={!autosaveEnabled}
												value={[autosaveInterval]}
												step={1}
												onValueChange={(v) => setAutosaveInterval(v[0])}
											/>
											<Flex gap="1" wrap="wrap" mt="1">
												{[1, 2, 5, 10, 15, 30].map((mins) => (
													<Button
														key={mins}
														size="1"
														variant={
															autosaveInterval === mins ? "solid" : "soft"
														}
														disabled={!autosaveEnabled}
														onClick={() => setAutosaveInterval(mins)}
													>
														{mins}m
													</Button>
												))}
											</Flex>
										</Flex>
									</Box>
								</Flex>
							</Card>

							<Card>
								<Flex gap="3" align="center">
									<Stack24Regular />
									<Box flexGrow="1">
										<Flex direction="column" gap="2" align="start">
											<Flex
												align="center"
												justify="between"
												style={{ alignSelf: "stretch" }}
											>
												<Text>
													{t(
														"settings.common.autosave.limit",
														"Snapshots to keep",
													)}
												</Text>
												<Text wrap="nowrap" color="gray" size="1">
													{autosaveLimit}
												</Text>
											</Flex>
											<Slider
												min={1}
												max={50}
												disabled={!autosaveEnabled}
												value={[autosaveLimit]}
												step={1}
												onValueChange={(v) => setAutosaveLimit(v[0])}
											/>
										</Flex>
									</Box>
								</Flex>
							</Card>
						</Flex>
					)}

					{(shouldShow("files-cloud-audio") ||
						shouldShow("files-download-audio")) && (
						<Flex direction="column" gap="2" data-section-id="files-media">
							<Heading size="4">
								{t("settings.group.cloud", "Cloud & Media Downloads")}
							</Heading>

							{shouldShow("files-cloud-audio") && (
								<Card data-setting-id="files-cloud-audio">
									<Text as="label">
										<Flex gap="3" align="center">
											<Cloud24Regular />
											<Box flexGrow="1">
												<Flex direction="column" gap="1">
													<Flex align="center" justify="between" gap="4">
														<Flex align="center" gap="2">
															<Text>
																{t(
																	"settings.common.autoLoadCloudAudio",
																	"Load audio when opening cloud saves",
																)}
															</Text>
															<Badge color="orange" size="1" variant="soft">
																Beta
															</Badge>
														</Flex>
														<Switch
															checked={autoLoadCloudAudio}
															onCheckedChange={setAutoLoadCloudAudio}
														/>
													</Flex>
													<Text size="1" color="gray">
														{t(
															"settings.common.autoLoadCloudAudioDesc",
															"Automatically load attached audio or match local audio files when loading from cloud saves.",
														)}
													</Text>
												</Flex>
											</Box>
										</Flex>
									</Text>
								</Card>
							)}

							{shouldShow("files-download-audio") && (
								<Card data-setting-id="files-download-audio">
									<Text as="label">
										<Flex gap="3" align="center">
											<ArrowDownload24Regular />
											<Box flexGrow="1">
												<Flex direction="column" gap="1">
													<Flex align="center" justify="between" gap="4">
														<Flex align="center" gap="2">
															<Text>
																{t(
																	"settings.common.downloadAudioOnLyricImport",
																	"Download audio when importing lyrics",
																)}
															</Text>
															<Badge color="orange" size="1" variant="soft">
																Beta
															</Badge>
														</Flex>
														<Switch
															checked={downloadAudioOnLyricImport}
															onCheckedChange={setDownloadAudioOnLyricImport}
														/>
													</Flex>
													<Text size="1" color="gray">
														{t(
															"settings.common.downloadAudioOnLyricImportDesc",
															"Automatically search and download matching audio into the app when importing lyrics.",
														)}
													</Text>
													{downloadAudioOnLyricImport && (
														<Flex align="center" gap="2" mt="1">
															<Text size="1" color="gray">
																{t(
																	"joox.downloaderSource",
																	"Audio Downloader:",
																)}
															</Text>
															<Select.Root
																size="1"
																value={displayAudioSource}
																onValueChange={(
																	val: LyricImportAudioSource,
																) => {
																	if (isDesktop || val !== "ytdlp") {
																		setLyricImportAudioSource(val);
																	}
																}}
															>
																<Select.Trigger
																	style={{
																		height: 22,
																		fontSize: 11,
																		padding: "0 8px",
																		borderRadius: "var(--radius-1)",
																		minWidth: 155,
																	}}
																/>
																<Select.Content position="popper">
																	<Select.Item value="dm">
																		{t(
																			"joox.dmDownloader",
																			"Deezer (DM Revival)",
																		)}
																	</Select.Item>
																	<Select.Item value="all">
																		{t(
																			"joox.allSourcesDownloader",
																			"All Sources (Auto)",
																		)}
																	</Select.Item>
																	<Select.Item value="kuwo">
																		{t("joox.kuwoDownloader", "Kuwo Music")}
																	</Select.Item>
																	<Select.Item value="joox">
																		{t("joox.jooxDownloader", "JOOX")}
																	</Select.Item>
																	<Select.Item value="qq">
																		{t("joox.qqDownloader", "QQ Music")}
																	</Select.Item>
																	<Select.Item
																		value="ytdlp"
																		disabled={!isDesktop}
																	>
																		{t("joox.ytdlpDownloader", "yt-dlp")}
																		{!isDesktop
																			? ` (${t("downloader.desktopOnlyShort", "Desktop only")})`
																			: ""}
																	</Select.Item>
																</Select.Content>
															</Select.Root>
														</Flex>
													)}
													{isDesktop && (
														<Flex
															align="center"
															justify="between"
															gap="3"
															mt="2"
															pt="2"
															style={{ borderTop: "1px solid var(--gray-a4)" }}
														>
															<Flex
																direction="column"
																gap="0"
																style={{ minWidth: 0 }}
															>
																<Text size="1" weight="medium">
																	{t(
																		"settings.common.audioDownloadFolder",
																		"Save downloaded audio to folder",
																	)}
																</Text>
																<Text
																	size="1"
																	color="gray"
																	style={{
																		overflow: "hidden",
																		textOverflow: "ellipsis",
																		whiteSpace: "nowrap",
																	}}
																	title={audioDownloadFolder || undefined}
																>
																	{audioDownloadFolder ||
																		t(
																			"settings.common.audioDownloadFolderUnset",
																			"Not set (in-app cache only)",
																		)}
																</Text>
															</Flex>
															<Flex
																align="center"
																gap="1"
																style={{ flexShrink: 0 }}
															>
																<Button
																	type="button"
																	size="1"
																	variant="soft"
																	style={{ cursor: "pointer" }}
																	onClick={async (e) => {
																		e.preventDefault();
																		try {
																			const { open } = await import(
																				"@tauri-apps/plugin-dialog"
																			);
																			const selected = await open({
																				directory: true,
																				multiple: false,
																				defaultPath:
																					audioDownloadFolder || undefined,
																			});
																			if (
																				typeof selected === "string" &&
																				selected
																			) {
																				setAudioDownloadFolder(selected);
																			}
																		} catch (err) {
																			console.warn(
																				"Failed to pick audio download folder:",
																				err,
																			);
																		}
																	}}
																>
																	{t("common.chooseFolder", "Choose Folder...")}
																</Button>
																{audioDownloadFolder && (
																	<Button
																		type="button"
																		size="1"
																		variant="ghost"
																		color="gray"
																		style={{ cursor: "pointer" }}
																		onClick={(e) => {
																			e.preventDefault();
																			setAudioDownloadFolder("");
																		}}
																	>
																		{t("common.clear", "Clear")}
																	</Button>
																)}
															</Flex>
														</Flex>
													)}
												</Flex>
											</Box>
										</Flex>
									</Text>
								</Card>
							)}
						</Flex>
					)}
				</Flex>
			)}
		</Flex>
	);
};
