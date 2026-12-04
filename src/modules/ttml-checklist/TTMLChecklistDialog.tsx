import {
	Add16Regular,
	Album20Regular,
	ArrowDownload16Regular,
	ArrowSync16Regular,
	CheckmarkCircle16Filled,
	Circle16Regular,
	Cloud16Regular,
	CloudArrowDown16Regular,
	Delete16Regular,
	Dismiss16Regular,
	DocumentArrowDown16Regular,
	DocumentArrowUp16Regular,
	Edit16Regular,
	Globe16Regular,
	List16Regular,
	MusicNote2Filled,
	ClipboardTaskListLtrFilled,
	Search16Regular,
	Sparkle16Regular,
	Star16Filled,
	Star16Regular,
	Timer16Regular,
	TopSpeed16Regular,
	Database16Regular,
	DataUsage20Regular,
} from "@fluentui/react-icons";
import {
	Badge,
	Box,
	Button,
	Card,
	Checkbox,
	Dialog,
	Flex,
	IconButton,
	Progress,
	ScrollArea,
	Select,
	Spinner,
	Text,
	TextArea,
	TextField,
	Tooltip,
} from "@radix-ui/themes";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
	memo,
	useCallback,
	useDeferredValue,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { ViewportList } from "react-viewport-list";
import { useFileOpener } from "$/hooks/useFileOpener";
import { openExternal } from "$/utils/openExternal";
import { getProgressBadgeColor } from "$/components/TopMenu/HeaderFileInfo";
import { extractSpotifyTrackId } from "$/modules/apple-ttml/api/client";
import { audioEngine } from "$/modules/audio/audio-engine";
import { audioCoverArtAtom } from "$/modules/audio/states";
import {
	downloadCloudAudio,
	loadTTMLFromCloud,
} from "$/modules/cloud/ttmlStorage";
import { tryReloadAudioFromComputer } from "$/modules/audio/utils/autoReloadAudio";
import {
	GeniusApi,
	GeniusResolver,
	isGeniusSongUrl,
} from "$/modules/genius/api/client";
import { LrcLibApi } from "$/modules/lrclib/api/client";
import { LyricallyApi } from "$/modules/lyrically/api/client";
import { JooxApi } from "$/modules/joox/api/client";
import {
	autoLoadCloudAudioAtom,
	geniusApiKeyAtom,
	jooxApiTokenAtom,
	jooxAudioQualityAtom,
} from "$/modules/settings/states/index.ts";
import { isSpotifyUrl, SpotifyResolver } from "$/modules/spotify/client";
import {
	appleTtmlImportDialogAtom,
	geniusImportLyricsDialogAtom,
	importFromLRCLIBDialogAtom,
	importLyricsPrefillAtom,
	jooxAudioSearchDialogAtom,
	lyricallyImportLyricsDialogAtom,
	openAccountSettingsAtom,
	ttmlChecklistDialogAtom,
} from "$/states/dialogs.ts";
import { lyricLinesAtom, projectIdentityAtom } from "$/states/main.ts";
import {
	exportChecklistToFile,
	parseChecklistJson,
	saveChecklistToCloud,
	useChecklistSyncStatus,
} from "./cloudSync";
import { type AlbumTrackItem, ImportAlbumModal } from "./ImportAlbumModal";
import {
	addChecklistEntry,
	addEntryToTombstones,
	clearEntryFromTombstones,
	createChecklistEntry,
	deleteChecklistEntry,
	filterTombstonedEntries,
	isChecklistEntryCompleted,
	isChecklistEntryInProgress,
	isChecklistEntryNotStarted,
	normalizeChecklistEntries,
	setChecklistEntryCompleted,
	toggleChecklistEntryFavorite,
	toggleChecklistEntrySharePublicly,
	toggleChecklistEntryUploadedToDb,
	type TTMLChecklistEntry,
	type TTMLChecklistEntryInput,
	updateChecklistEntry,
} from "./logic";
import {
	checklistDeletedTombstonesAtom,
	checklistShowPlayStatsAtom,
	checklistShowUploadedToDbAtom,
	checklistShowWordLineCountAtom,
	spicyLyricsApiKeyAtom,
	ttmlChecklistAtom,
} from "./states";
import { fetchSpotifyPlayCount, formatCompactCount } from "./spotifyStats";
import {
	checkSpicyLyricsWordSync,
	getCachedSpicyWordSync,
	type SpicyWordSyncStatus,
} from "./spicyLyricsApi";
import { parseLyric } from "$/modules/project/logic/ttml-parser";

type ProviderSearchResult = {
	id: string | number;
	name: string;
	artist: string;
	album?: string;
	cover?: string;
	source: "genius" | "lyrically" | "lrclib";
};

type EntryFormProps = {
	initial?: TTMLChecklistEntry;
	onCancel?: () => void;
	onSubmit: (input: TTMLChecklistEntryInput) => void;
};

const EntryForm = ({ initial, onCancel, onSubmit }: EntryFormProps) => {
	const { t } = useTranslation();
	const [song, setSong] = useState(initial?.song ?? "");
	const [artist, setArtist] = useState(initial?.artist ?? "");
	const [album, setAlbum] = useState(initial?.album ?? "");
	const [coverArt, setCoverArt] = useState(initial?.coverArt ?? "");
	const [source, setSource] = useState<
		"genius" | "lyrically" | "lrclib" | "spotify" | undefined
	>(initial?.source ?? "genius");
	const [sourceId, setSourceId] = useState<string | number | undefined>(
		initial?.sourceId,
	);
	const sourceUrl = initial?.sourceUrl;
	const [notes, setNotes] = useState(initial?.notes ?? "");
	const [status, setStatus] = useState<
		"not-started" | "in-progress" | "completed"
	>(
		initial?.completed
			? "completed"
			: initial?.status
				? initial.status
				: initial?.cloudDocId
					? "in-progress"
					: "not-started",
	);
	const [uploadedToDatabase, setUploadedToDatabase] = useState(
		initial?.uploadedToDatabase ?? false,
	);
	const [sharePublicly, setSharePublicly] = useState(
		initial?.sharePublicly ?? false,
	);

	// Provider Search state
	const [showProviderSearch, setShowProviderSearch] = useState(!initial);
	const [searchProvider, setSearchProvider] = useState<
		"genius" | "lyrically" | "lrclib"
	>("genius");
	const [providerQuery, setProviderQuery] = useState("");
	const [providerResults, setProviderResults] = useState<
		ProviderSearchResult[]
	>([]);
	const [isSearchingProvider, setIsSearchingProvider] = useState(false);
	const [hasSearchedProvider, setHasSearchedProvider] = useState(false);
	const [isHoveringCover, setIsHoveringCover] = useState(false);

	const projectIdentity = useAtomValue(projectIdentityAtom);
	const lyricLines = useAtomValue(lyricLinesAtom);
	const audioCoverArt = useAtomValue(audioCoverArtAtom);
	const geniusApiKey = useAtomValue(geniusApiKeyAtom);

	const fileInputRef = useRef<HTMLInputElement>(null);
	const searchFieldRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		if (showProviderSearch) {
			const timer = setTimeout(() => {
				searchFieldRef.current?.focus();
			}, 60);
			return () => clearTimeout(timer);
		}
	}, [showProviderSearch]);

	const handleImportCurrent = () => {
		const metaAlbum = lyricLines.metadata.find(
			(m) => m.key.toLowerCase() === "album",
		)?.value[0];
		const metaCover = lyricLines.metadata.find(
			(m) =>
				m.key.toLowerCase() === "cover_art" || m.key.toLowerCase() === "cover",
		)?.value[0];

		if (projectIdentity.name && !projectIdentity.isUntitled) {
			setSong(projectIdentity.name);
		}
		if (projectIdentity.artist) {
			setArtist(projectIdentity.artist);
		}
		if (metaAlbum) {
			setAlbum(metaAlbum);
		}
		const currentCover = audioCoverArt || metaCover;
		if (currentCover) {
			setCoverArt(currentCover);
		}
	};

	const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = (loadEvt) => {
			if (typeof loadEvt.target?.result === "string") {
				setCoverArt(loadEvt.target.result);
			}
		};
		reader.readAsDataURL(file);
		e.target.value = "";
	};

	const handleSearchProvider = async () => {
		if (!providerQuery.trim()) return;
		setIsSearchingProvider(true);
		setHasSearchedProvider(true);
		setProviderResults([]);

		let effectiveQuery = providerQuery.trim();
		let spotifyTrack: import("$/modules/spotify/client").ResolvedTrack | null =
			null;
		let geniusSong:
			| import("$/modules/genius/api/client").GeniusResolvedSong
			| null = null;

		if (isSpotifyUrl(effectiveQuery)) {
			try {
				spotifyTrack = await SpotifyResolver.resolveTrack(effectiveQuery);
				if (spotifyTrack) {
					effectiveQuery = spotifyTrack.artist
						? `${spotifyTrack.artist} ${spotifyTrack.title}`
						: spotifyTrack.title;
					setProviderQuery(effectiveQuery);
				}
			} catch (err) {
				console.warn("Failed to resolve Spotify track link:", err);
			}
		} else if (isGeniusSongUrl(effectiveQuery)) {
			try {
				geniusSong = await GeniusResolver.resolveSong(
					effectiveQuery,
					geniusApiKey,
				);
				if (geniusSong) {
					effectiveQuery = geniusSong.artist
						? `${geniusSong.artist} ${geniusSong.title}`
						: geniusSong.title;
					setProviderQuery(effectiveQuery);
				}
			} catch (err) {
				console.warn("Failed to resolve Genius song link:", err);
			}
		}

		try {
			let hits: ProviderSearchResult[] = [];
			try {
				if (searchProvider === "genius") {
					const res = await GeniusApi.search(effectiveQuery, geniusApiKey);
					hits = res.response.hits.map(({ result }) => ({
						id: result.id,
						name: result.title,
						artist: result.primary_artist.name,
						album: result.album?.name,
						cover:
							result.song_art_image_url || result.song_art_image_thumbnail_url,
						source: "genius",
					}));
				} else if (searchProvider === "lrclib") {
					const res = await LrcLibApi.search(effectiveQuery);
					hits = res.map((track) => ({
						id: track.id,
						name: track.name,
						artist: track.artistName,
						album: track.albumName,
						source: "lrclib",
					}));
				} else {
					const res = await LyricallyApi.search(effectiveQuery);
					hits = res.map((track, idx) => ({
						id: `${track.artist}-${track.name}-${idx}`,
						name: track.name,
						artist: track.artist,
						album: track.album,
						cover: track.cover,
						source: "lyrically",
					}));
				}
			} catch (providerErr) {
				console.warn("Provider query failed:", providerErr);
			}

			if (spotifyTrack) {
				hits.unshift({
					id: spotifyTrack.id,
					name: spotifyTrack.title,
					artist: spotifyTrack.artist,
					album: spotifyTrack.album,
					cover: spotifyTrack.cover,
					source: "genius",
				});
			} else if (geniusSong) {
				const currentGeniusSong = geniusSong;
				const existingIndex = hits.findIndex(
					(h) => Number(h.id) === currentGeniusSong.id,
				);
				if (existingIndex > 0) {
					const [matched] = hits.splice(existingIndex, 1);
					hits.unshift(matched);
				} else if (existingIndex === -1) {
					hits.unshift({
						id: currentGeniusSong.id,
						name: currentGeniusSong.title,
						artist: currentGeniusSong.artist,
						album: currentGeniusSong.album,
						cover: currentGeniusSong.cover,
						source: "genius",
					});
				}
			}

			setProviderResults(hits);
		} catch (err) {
			console.error("Provider search failed:", err);
		} finally {
			setIsSearchingProvider(false);
		}
	};

	const handleSelectSearchResult = (hit: ProviderSearchResult) => {
		setSong(hit.name);
		setArtist(hit.artist);
		if (hit.album) setAlbum(hit.album);
		if (hit.cover) setCoverArt(hit.cover);
		setSource(hit.source);
		setSourceId(hit.id);
		setShowProviderSearch(false);
	};

	const valid = song.trim().length > 0;

	return (
		<Card
			variant="surface"
			style={{
				padding: "16px",
				marginBottom: "14px",
				borderRadius: "14px",
				border: "1px solid var(--accent-a5)",
				backgroundColor: "var(--gray-a2)",
			}}
		>
			<Flex direction="column" gap="3" asChild>
				<form
					onSubmit={(event) => {
						event.preventDefault();
						if (valid) {
							onSubmit({
								song,
								artist,
								album,
								coverArt,
								source,
								sourceId,
								sourceUrl,
								notes,
								uploadedToDatabase,
								sharePublicly,
								completed: status === "completed",
								status,
							});
						}
					}}
				>
					<Flex justify="between" align="center" wrap="wrap" gap="2">
						<Text size="2" weight="bold">
							{initial
								? t("ttmlChecklist.edit", "Edit checklist item")
								: t("ttmlChecklist.newItem", "New Song")}
						</Text>
						<Flex gap="2">
							<Button
								type="button"
								size="1"
								variant={showProviderSearch ? "solid" : "soft"}
								color={showProviderSearch ? undefined : "gray"}
								onClick={() => setShowProviderSearch((prev) => !prev)}
							>
								<Globe16Regular />
								{t(
									"ttmlChecklist.searchProvider",
									"Search Genius / Lyrics Providers",
								)}
							</Button>
							<Button
								type="button"
								size="1"
								variant="soft"
								color="cyan"
								onClick={handleImportCurrent}
							>
								<ArrowDownload16Regular />
								{t(
									"ttmlChecklist.importCurrent",
									"Import from Current Project",
								)}
							</Button>
						</Flex>
					</Flex>

					{/* Provider Search Sub-Panel */}
					{showProviderSearch && (
						<Box
							p="3"
							style={{
								backgroundColor: "var(--gray-a3)",
								borderRadius: "10px",
								border: "1px solid var(--gray-a5)",
							}}
						>
							<Flex gap="2" align="center" mb="2" wrap="wrap">
								<Select.Root
									value={searchProvider}
									onValueChange={(val) =>
										setSearchProvider(val as "genius" | "lyrically" | "lrclib")
									}
									size="1"
								>
									<Select.Trigger />
									<Select.Content>
										<Select.Item value="genius">Genius</Select.Item>
										<Select.Item value="lrclib">LRCLIB</Select.Item>
										<Select.Item value="lyrically">Lyrically</Select.Item>
									</Select.Content>
								</Select.Root>
								<Box style={{ flex: 1, minWidth: "180px" }}>
									<TextField.Root
										ref={searchFieldRef}
										size="1"
										placeholder={t(
											"ttmlChecklist.searchProviderPlaceholder",
											"Search song, artist, or paste Spotify track link…",
										)}
										value={providerQuery}
										onChange={(e) => setProviderQuery(e.currentTarget.value)}
										autoFocus={showProviderSearch}
										onKeyDown={(e) => {
											if (e.key === "Enter") {
												e.preventDefault();
												void handleSearchProvider();
											}
										}}
									>
										<TextField.Slot>
											<Search16Regular />
										</TextField.Slot>
									</TextField.Root>
								</Box>
								<Button
									type="button"
									size="1"
									variant="solid"
									onClick={() => void handleSearchProvider()}
									disabled={isSearchingProvider || !providerQuery.trim()}
								>
									{isSearchingProvider ? (
										<Spinner size="1" />
									) : (
										t("ttmlChecklist.searchProviderBtn", "Search")
									)}
								</Button>
							</Flex>

							{/* Provider Search Results List */}
							{isSearchingProvider && (
								<Flex justify="center" p="3">
									<Spinner size="2" />
								</Flex>
							)}

							{!isSearchingProvider && providerResults.length > 0 && (
								<ScrollArea
									type="auto"
									scrollbars="vertical"
									style={{ maxHeight: "160px" }}
								>
									<Flex direction="column" gap="1" pr="2">
										{providerResults.map((hit) => (
											<Flex
												key={hit.id}
												justify="between"
												align="center"
												gap="2"
												p="2"
												style={{
													borderRadius: "6px",
													backgroundColor: "var(--gray-a2)",
													cursor: "pointer",
													transition: "background 0.1s",
													minWidth: 0,
													overflow: "hidden",
												}}
												onClick={() => handleSelectSearchResult(hit)}
											>
												<Flex
													gap="2"
													align="center"
													style={{ flex: 1, minWidth: 0, overflow: "hidden" }}
												>
													{hit.cover ? (
														<img
															src={hit.cover}
															alt={hit.name}
															crossOrigin="anonymous"
															referrerPolicy="no-referrer"
															style={{
																width: "28px",
																height: "28px",
																borderRadius: "4px",
																objectFit: "cover",
																flexShrink: 0,
															}}
														/>
													) : (
														<Box
															style={{
																width: "28px",
																height: "28px",
																borderRadius: "4px",
																backgroundColor: "var(--gray-a4)",
																display: "flex",
																alignItems: "center",
																justifyContent: "center",
																flexShrink: 0,
															}}
														>
															<MusicNote2Filled
																style={{ width: 14, height: 14 }}
															/>
														</Box>
													)}
													<Flex
														direction="column"
														style={{ flex: 1, minWidth: 0, overflow: "hidden" }}
													>
														<Text
															size="1"
															weight="bold"
															truncate
															style={{ maxWidth: "100%", display: "block" }}
														>
															{hit.name}
														</Text>
														<Text
															size="1"
															color="gray"
															truncate
															style={{ maxWidth: "100%", display: "block" }}
														>
															{hit.artist} {hit.album ? `• ${hit.album}` : ""}
														</Text>
													</Flex>
												</Flex>
												<Badge
													size="1"
													variant="soft"
													style={{ flexShrink: 0, whiteSpace: "nowrap" }}
												>
													Select
												</Badge>
											</Flex>
										))}
									</Flex>
								</ScrollArea>
							)}

							{!isSearchingProvider &&
								hasSearchedProvider &&
								providerResults.length === 0 && (
									<Box py="2">
										<Text size="1" color="gray" align="center" as="div">
											{t(
												"ttmlChecklist.noProviderResults",
												"No results found from lyric providers.",
											)}
										</Text>
									</Box>
								)}
						</Box>
					)}

					{/* Manual Details Grid */}
					<Flex gap="3" align="start">
						{/* Cover Art Preview / Upload Column */}
						<Flex direction="column" gap="1" align="center">
							<Tooltip content={t("ttmlChecklist.uploadCover", "Upload Cover")}>
								<Box
									role="button"
									tabIndex={0}
									onClick={() => fileInputRef.current?.click()}
									onKeyDown={(e) => {
										if (e.key === "Enter" || e.key === " ") {
											e.preventDefault();
											fileInputRef.current?.click();
										}
									}}
									onMouseEnter={() => setIsHoveringCover(true)}
									onMouseLeave={() => setIsHoveringCover(false)}
									style={{
										width: "80px",
										height: "80px",
										borderRadius: "10px",
										overflow: "hidden",
										backgroundColor: isHoveringCover
											? "var(--gray-a5)"
											: "var(--gray-a4)",
										border: isHoveringCover
											? "1px solid var(--accent-9)"
											: "1px solid var(--gray-a5)",
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										position: "relative",
										cursor: "pointer",
										transition: "border-color 0.15s, background-color 0.15s",
									}}
								>
									{coverArt ? (
										<img
											src={coverArt}
											alt={song || "Cover Art"}
											crossOrigin="anonymous"
											referrerPolicy="no-referrer"
											style={{
												width: "100%",
												height: "100%",
												objectFit: "cover",
												opacity: isHoveringCover ? 0.85 : 1,
												transition: "opacity 0.15s",
											}}
										/>
									) : (
										<MusicNote2Filled
											style={{
												width: "32px",
												height: "32px",
												color: isHoveringCover
													? "var(--accent-9)"
													: "var(--gray-8)",
												transition: "color 0.15s",
											}}
										/>
									)}
								</Box>
							</Tooltip>
							<input
								type="file"
								accept="image/*"
								ref={fileInputRef}
								style={{ display: "none" }}
								onChange={handleFileUpload}
							/>
							{coverArt && (
								<Flex gap="1" mt="1">
									<Button
										type="button"
										size="1"
										variant="ghost"
										color="red"
										onClick={() => setCoverArt("")}
										title={t("ttmlChecklist.removeCover", "Remove Cover")}
									>
										<Dismiss16Regular />
									</Button>
								</Flex>
							)}
						</Flex>

						{/* Fields Column */}
						<Flex direction="column" gap="2" style={{ flex: 1 }}>
							<Flex gap="2">
								<Box style={{ flex: 2 }}>
									<TextField.Root
										placeholder={t(
											"ttmlChecklist.songPlaceholder",
											"Song title *",
										)}
										value={song}
										onChange={(event) => setSong(event.currentTarget.value)}
										autoFocus={!initial && !showProviderSearch}
										required
										size="2"
									/>
								</Box>
								<Box style={{ flex: 2 }}>
									<TextField.Root
										placeholder={t(
											"ttmlChecklist.artistPlaceholder",
											"Artist (optional)",
										)}
										value={artist}
										onChange={(event) => setArtist(event.currentTarget.value)}
										size="2"
									/>
								</Box>
							</Flex>

							<Flex gap="2">
								<Box style={{ flex: 1 }}>
									<TextField.Root
										placeholder={t(
											"ttmlChecklist.albumPlaceholder",
											"Album (optional)",
										)}
										value={album}
										onChange={(event) => setAlbum(event.currentTarget.value)}
										size="2"
									/>
								</Box>
								<Box style={{ flex: 1 }}>
									<TextField.Root
										placeholder={t(
											"ttmlChecklist.coverArtPlaceholder",
											"Cover art image URL (optional)",
										)}
										value={coverArt}
										onChange={(event) => setCoverArt(event.currentTarget.value)}
										size="2"
									/>
								</Box>
							</Flex>
						</Flex>
					</Flex>

					<TextArea
						placeholder={t(
							"ttmlChecklist.notesPlaceholder",
							"Notes, checklist tasks, version, or timing idea (optional)",
						)}
						value={notes}
						onChange={(event) => setNotes(event.currentTarget.value)}
						rows={2}
						size="2"
					/>

					<Flex justify="between" align="center" mt="2" wrap="wrap" gap="3">
						<Flex align="center" gap="3" wrap="wrap">
							<Flex align="center" gap="2">
								<Text size="2" color="gray">
									{t("ttmlChecklist.statusLabel", "Status:")}
								</Text>
								<Select.Root
									value={status}
									onValueChange={(
										val: "not-started" | "in-progress" | "completed",
									) => setStatus(val)}
									size="1"
								>
									<Select.Trigger style={{ borderRadius: "6px" }} />
									<Select.Content>
										<Select.Item value="not-started">
											{t("ttmlChecklist.notStarted", "Not Started")}
										</Select.Item>
										<Select.Item value="in-progress">
											{t("ttmlChecklist.pending", "In Progress")}
										</Select.Item>
										<Select.Item value="completed">
											{t("ttmlChecklist.completed", "Completed")}
										</Select.Item>
									</Select.Content>
								</Select.Root>
							</Flex>

							<label
								style={{
									display: "inline-flex",
									alignItems: "center",
									gap: "8px",
									cursor: "pointer",
									userSelect: "none",
								}}
							>
								<Checkbox
									checked={uploadedToDatabase}
									onCheckedChange={(checked) =>
										setUploadedToDatabase(!!checked)
									}
								/>
								<Text size="2" color="gray">
									{t(
										"ttmlChecklist.uploadedToDatabase",
										"Uploaded to Database",
									)}
								</Text>
							</label>

							<label
								style={{
									display: "inline-flex",
									alignItems: "center",
									gap: "8px",
									cursor: "pointer",
									userSelect: "none",
								}}
								title={t(
									"ttmlChecklist.sharePubliclyTooltip",
									"Share publicly if this song is in progress of being synced or planned",
								)}
							>
								<Checkbox
									checked={sharePublicly}
									onCheckedChange={(checked) =>
										setSharePublicly(!!checked)
									}
								/>
								<Text size="2" color="gray">
									{t(
										"ttmlChecklist.sharePublicly",
										"Share Publicly (Planned / In-Progress)",
									)}
								</Text>
							</label>
						</Flex>

						<Flex justify="end" gap="2">
							{onCancel && (
								<Button
									type="button"
									variant="soft"
									color="gray"
									onClick={onCancel}
								>
									{t("ttmlChecklist.cancel", "Cancel")}
								</Button>
							)}
							<Button type="submit" disabled={!valid} variant="solid">
								{initial
									? t("ttmlChecklist.save", "Save")
									: t("ttmlChecklist.add", "Add to checklist")}
							</Button>
						</Flex>
					</Flex>
				</form>
			</Flex>
		</Card>
	);
};

const wordLineCountCache = new Map<
	string,
	{ lines: number; words: number } | null
>();

function countLinesAndWords(lines: { words?: { word: string }[] }[]): {
	lines: number;
	words: number;
} {
	let lineCount = 0;
	let wordCount = 0;
	for (const line of lines) {
		const nonEmptyWords = (line.words ?? []).filter(
			(w) => w.word.trim().length > 0,
		);
		if (nonEmptyWords.length > 0) {
			lineCount++;
			wordCount += nonEmptyWords.length;
		}
	}
	return { lines: lineCount, words: wordCount };
}

function countPlainLyricsLinesAndWords(text: string): {
	lines: number;
	words: number;
} {
	let lineCount = 0;
	let wordCount = 0;
	for (const rawLine of text.split(/\r?\n/)) {
		const trimmed = rawLine.trim();
		if (!trimmed || /^\[[^\]]+\]$/.test(trimmed)) continue;
		const cleaned = trimmed
			.replace(/\[\d{1,2}:\d{2}(?:[.:]\d+)?\]/g, " ")
			.replace(/<\d{1,2}:\d{2}(?:[.:]\d+)?>/g, " ")
			.trim();
		if (!cleaned) continue;
		const words = cleaned.split(/\s+/).filter(Boolean);
		if (words.length > 0) {
			lineCount++;
			wordCount += words.length;
		}
	}
	return { lines: lineCount, words: wordCount };
}

const ChecklistEntryCard = memo(
	({
		entry,
		onComplete,
		onDelete,
		onEdit,
		onImportLyrics,
		onImportAppleTtml,
		onLoadCloud,
		isLoadingCloud,
		onToggleFavorite,
		showUploadedToDb,
		showPlayStats,
		showWordLineCount,
		activeProjectStats,
		spicyLyricsApiKey,
		geniusApiKey,
		onToggleUploadedToDb,
		onToggleSharePublicly,
	}: {
		entry: TTMLChecklistEntry;
		onComplete: (id: string, completed: boolean) => void;
		onDelete: (id: string) => void;
		onEdit: (id: string, input: TTMLChecklistEntryInput) => void;
		onImportLyrics: (entry: TTMLChecklistEntry) => void;
		onImportAppleTtml?: (entry: TTMLChecklistEntry) => void;
		onLoadCloud?: (docId: string) => void;
		isLoadingCloud?: boolean;
		onToggleFavorite?: (id: string) => void;
		showUploadedToDb?: boolean;
		showPlayStats?: boolean;
		showWordLineCount?: boolean;
		activeProjectStats?: { lines: number; words: number } | null;
		spicyLyricsApiKey?: string;
		geniusApiKey?: string;
		onToggleUploadedToDb?: (id: string) => void;
		onToggleSharePublicly?: (id: string) => void;
	}) => {
		const { t } = useTranslation();
		const [editing, setEditing] = useState(false);
		const [playCount, setPlayCount] = useState<number | null>(null);
		const [wordLineCount, setWordLineCount] = useState<{
			lines: number;
			words: number;
		} | null>(null);
		const [spicySyncStatus, setSpicySyncStatus] = useState<
			SpicyWordSyncStatus | undefined
		>(() => getCachedSpicyWordSync(entry.id));
		const [checkingSpicySync, setCheckingSpicySync] = useState(false);

		useEffect(() => {
			setSpicySyncStatus(getCachedSpicyWordSync(entry.id));
		}, [entry.id]);

		const handleCheckSpicySync = async (force = false) => {
			if (!spicyLyricsApiKey?.trim() || checkingSpicySync) return;
			setCheckingSpicySync(true);
			try {
				const result = await checkSpicyLyricsWordSync({
					apiKey: spicyLyricsApiKey,
					entry,
					force,
				});
				setSpicySyncStatus(result);
			} finally {
				setCheckingSpicySync(false);
			}
		};

		useEffect(() => {
			if (!showPlayStats) {
				setPlayCount(null);
				return;
			}
			let cancelled = false;
			void fetchSpotifyPlayCount({
				source: entry.source,
				sourceId: entry.sourceId,
				sourceUrl: entry.sourceUrl,
				song: entry.song,
				artist: entry.artist,
			}).then((count) => {
				if (!cancelled) setPlayCount(count);
			});
			return () => {
				cancelled = true;
			};
		}, [
			showPlayStats,
			entry.source,
			entry.sourceId,
			entry.sourceUrl,
			entry.song,
			entry.artist,
		]);

		useEffect(() => {
			if (!showWordLineCount) {
				setWordLineCount(null);
				return;
			}
			if (activeProjectStats) {
				setWordLineCount(activeProjectStats);
				return;
			}
			if (entry.cloudDocId) {
				const docId = entry.cloudDocId;
				if (wordLineCountCache.has(docId)) {
					setWordLineCount(wordLineCountCache.get(docId) ?? null);
					return;
				}
				let cancelled = false;
				void loadTTMLFromCloud(docId)
					.then((doc) => {
						const parsed = parseLyric(doc.rawTTML);
						const counts = countLinesAndWords(parsed.lyricLines);
						wordLineCountCache.set(docId, counts);
						if (!cancelled) setWordLineCount(counts);
					})
					.catch(() => {});
				return () => {
					cancelled = true;
				};
			}

			const cacheKey = `entry:${entry.id}:${entry.source ?? ""}:${entry.sourceId ?? ""}:${entry.song}:${entry.artist}`;
			if (wordLineCountCache.has(cacheKey)) {
				setWordLineCount(wordLineCountCache.get(cacheKey) ?? null);
				return;
			}

			let cancelled = false;
			void (async () => {
				try {
					let lyricsText = "";

					const geniusSongId =
						entry.source === "genius" &&
						entry.sourceId !== undefined &&
						Number.isFinite(Number(entry.sourceId)) &&
						Number(entry.sourceId) > 0
							? Number(entry.sourceId)
							: null;
					const geniusUrl =
						entry.sourceUrl && isGeniusSongUrl(entry.sourceUrl)
							? entry.sourceUrl
							: null;

					if (geniusSongId || geniusUrl) {
						let targetId = geniusSongId;
						if (!targetId && geniusUrl) {
							const resolved = await GeniusResolver.resolveSong(geniusUrl);
							if (resolved?.id) targetId = resolved.id;
						}
						if (targetId) {
							lyricsText = await GeniusApi.getLyrics(targetId).catch(() => "");
						}
					} else if (
						entry.source === "lrclib" &&
						entry.sourceId !== undefined &&
						Number.isFinite(Number(entry.sourceId)) &&
						Number(entry.sourceId) > 0
					) {
						const track = await LrcLibApi.getById(Number(entry.sourceId)).catch(
							() => null,
						);
						lyricsText = track?.plainLyrics || track?.syncedLyrics || "";
					} else if (
						entry.source === "lyrically" &&
						entry.song &&
						entry.artist
					) {
						const track = await LyricallyApi.getLyrics(
							entry.song,
							entry.artist,
						).catch(() => null);
						lyricsText = track?.lyrics || "";
					}

					if (!lyricsText.trim() && entry.song.trim()) {
						const query = [entry.song, entry.artist].filter(Boolean).join(" ").trim();
						const lrcResults = await LrcLibApi.search(query).catch(() => []);
						const match = lrcResults.find(
							(item) => item.plainLyrics || item.syncedLyrics,
						);
						if (match) {
							lyricsText = match.plainLyrics || match.syncedLyrics || "";
						}
					}

					if (!lyricsText.trim() && geniusApiKey?.trim() && entry.song.trim()) {
						const query = [entry.song, entry.artist].filter(Boolean).join(" ").trim();
						const hits = await GeniusApi.search(query, geniusApiKey.trim()).catch(
							() => [],
						);
						if (hits[0]?.id) {
							lyricsText = await GeniusApi.getLyrics(hits[0].id).catch(() => "");
						}
					}

					if (!lyricsText.trim() && entry.song.trim() && entry.artist.trim()) {
						const track = await LyricallyApi.getLyrics(
							entry.song,
							entry.artist,
						).catch(() => null);
						lyricsText = track?.lyrics || "";
					}

					if (!lyricsText.trim()) return;
					const counts = countPlainLyricsLinesAndWords(lyricsText);
					if (counts.lines <= 0) return;
					wordLineCountCache.set(cacheKey, counts);
					if (!cancelled) setWordLineCount(counts);
				} catch {
					// Ignore transient lookup failures so items can retry later.
				}
			})();

			return () => {
				cancelled = true;
			};
		}, [
			showWordLineCount,
			activeProjectStats,
			entry.id,
			entry.cloudDocId,
			entry.source,
			entry.sourceId,
			entry.sourceUrl,
			entry.song,
			entry.artist,
			geniusApiKey,
		]);

		if (editing) {
			return (
				<EntryForm
					initial={entry}
					onCancel={() => setEditing(false)}
					onSubmit={(input) => {
						onEdit(entry.id, input);
						setEditing(false);
					}}
				/>
			);
		}

		return (
			<Card
				variant="surface"
				style={{
					width: "100%",
					boxSizing: "border-box",
					padding: "10px 12px",
					border: "1px solid var(--gray-a4)",
					boxShadow: "none",
					borderRadius: "12px",
					backgroundColor: entry.completed
						? "var(--gray-a2)"
						: "var(--color-surface, rgba(20, 20, 24, 0.75))",
					opacity: entry.completed ? 0.78 : 1,
					transition: "background-color 0.18s ease, border-color 0.18s ease, opacity 0.18s ease",
					contain: "layout style",
					marginBottom: "8px",
				}}
			>
				<Flex gap="3" align="center" style={{ width: "100%", minWidth: 0 }}>
					{/* Song Cover Art */}
					<Box
						style={{
							width: "48px",
							height: "48px",
							minWidth: "48px",
							borderRadius: "10px",
							overflow: "hidden",
							backgroundColor: "var(--gray-a4)",
							border: "1px solid var(--gray-a5)",
							boxShadow: "0 2px 8px rgba(0, 0, 0, 0.15)",
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							flexShrink: 0,
						}}
					>
						{entry.coverArt ? (
							<img
								src={entry.coverArt}
								alt={entry.song}
								loading="lazy"
								decoding="async"
								style={{
									width: "100%",
									height: "100%",
									objectFit: "cover",
									filter: entry.completed
										? "grayscale(70%) opacity(70%)"
										: "none",
								}}
							/>
						) : (
							<MusicNote2Filled
								style={{
									width: "24px",
									height: "24px",
									color: entry.completed ? "var(--gray-7)" : "var(--accent-9)",
								}}
							/>
						)}
					</Box>

					{/* Song & Meta Info */}
					<Flex direction="column" gap="1" style={{ flex: 1, minWidth: 0 }}>
						<Flex align="center" gap="2" style={{ minWidth: 0, width: "100%" }}>
							<Text
								weight="bold"
								size="3"
								title={entry.song}
								style={{
									textDecoration: entry.completed ? "line-through" : undefined,
									color: entry.completed ? "var(--gray-10)" : "inherit",
									whiteSpace: "nowrap",
									overflow: "hidden",
									textOverflow: "ellipsis",
									minWidth: 0,
									flexShrink: 1,
								}}
							>
								{entry.song}
							</Text>
							{entry.source && entry.source !== "genius" && (
								<Badge
									size="1"
									color={
										entry.source === "lrclib"
											? "cyan"
											: entry.source === "spotify"
												? "green"
												: "indigo"
									}
									variant="surface"
									style={{
										fontWeight: 600,
										letterSpacing: "0.4px",
										flexShrink: 0,
									}}
								>
									{entry.source.toUpperCase()}
								</Badge>
							)}
							{entry.cloudDocId && (
								<Tooltip content={t("ttmlChecklist.cloudLinked", "Cloud Linked")}>
									<Badge
										size="1"
										color="sky"
										variant="surface"
										aria-label={t("ttmlChecklist.cloudLinked", "Cloud Linked")}
										style={{ padding: "2px 4px", flexShrink: 0 }}
									>
										<Cloud16Regular style={{ width: 12, height: 12 }} />
									</Badge>
								</Tooltip>
							)}
							{entry.completed ? (
								<Tooltip content={t("ttmlChecklist.completed", "Completed")}>
									<Badge
										size="1"
										color="green"
										variant="soft"
										aria-label={t("ttmlChecklist.completed", "Completed")}
										style={{ padding: "2px 4px", flexShrink: 0 }}
									>
										<CheckmarkCircle16Filled style={{ width: 12, height: 12 }} />
									</Badge>
								</Tooltip>
							) : isChecklistEntryInProgress(entry) ? (
								<Tooltip content={t("ttmlChecklist.pending", "In Progress")}>
									<Badge
										size="1"
										color="amber"
										variant="surface"
										aria-label={t("ttmlChecklist.pending", "In Progress")}
										style={{ padding: "2px 4px", flexShrink: 0 }}
									>
										<Timer16Regular style={{ width: 12, height: 12 }} />
									</Badge>
								</Tooltip>
							) : (
								<Tooltip content={t("ttmlChecklist.notStarted", "Not Started")}>
									<Badge
										size="1"
										color="gray"
										variant="surface"
										aria-label={t("ttmlChecklist.notStarted", "Not Started")}
										style={{ padding: "2px 4px", flexShrink: 0 }}
									>
										<Circle16Regular style={{ width: 12, height: 12 }} />
									</Badge>
								</Tooltip>
							)}
							{entry.uploadedToDatabase && (
								<Tooltip
									content={t(
										"ttmlChecklist.uploadedToDbBadge",
										"Uploaded to Database",
									)}
								>
									<Badge
										size="1"
										color="purple"
										variant="surface"
										aria-label={t(
											"ttmlChecklist.uploadedToDbBadge",
											"Uploaded to Database",
										)}
										style={{ padding: "2px 4px", flexShrink: 0 }}
									>
										<Database16Regular style={{ width: 12, height: 12 }} />
									</Badge>
								</Tooltip>
							)}
							{entry.sharePublicly && (
								<Tooltip
									content={t("ttmlChecklist.publiclySharedBadge", "Public")}
								>
									<Badge
										size="1"
										color="indigo"
										variant="surface"
										aria-label={t("ttmlChecklist.publiclySharedBadge", "Public")}
										style={{ padding: "2px 4px", flexShrink: 0 }}
									>
										<Globe16Regular style={{ width: 12, height: 12 }} />
									</Badge>
								</Tooltip>
							)}
						</Flex>

						<Flex align="center" gap="2" style={{ minWidth: 0, width: "100%" }}>
							{entry.artist && (
								<Text
									size="2"
									color="gray"
									title={entry.artist}
									style={{
										whiteSpace: "nowrap",
										overflow: "hidden",
										textOverflow: "ellipsis",
										minWidth: 0,
										flexShrink: 1,
									}}
								>
									{entry.artist}
								</Text>
							)}
							{entry.artist && entry.album && (
								<Text size="1" color="gray" style={{ flexShrink: 0 }}>
									•
								</Text>
							)}
							{entry.album && (
								<Badge
									size="1"
									color="gray"
									variant="surface"
									title={entry.album}
									style={{
										maxWidth: "200px",
										overflow: "hidden",
										textOverflow: "ellipsis",
										whiteSpace: "nowrap",
										flexShrink: 1,
									}}
								>
									{entry.album}
								</Badge>
							)}
						</Flex>

						{entry.notes && (
							<details style={{ marginTop: "4px" }}>
								<summary
									style={{
										fontSize: "12px",
										color: "var(--gray-10)",
										cursor: "pointer",
									}}
								>
									{t("ttmlChecklist.showNotes", "Show notes")}
								</summary>
								<Text
									size="2"
									as="div"
									mt="1"
									style={{
										whiteSpace: "pre-wrap",
										color: "var(--gray-11)",
										backgroundColor: "var(--gray-a3)",
										padding: "6px 8px",
										borderRadius: "6px",
									}}
								>
									{entry.notes}
								</Text>
							</details>
						)}
					</Flex>

					{/* Action Buttons */}
					<Flex
						gap="2"
						align="center"
						style={{ flexShrink: 0, marginLeft: "auto" }}
					>
						{/* Download / Open Cloud TTML Button */}
						{entry.cloudDocId && (
							<Tooltip
								content={t(
									"ttmlChecklist.loadCloudTTMLTooltip",
									"Download & load linked TTML from Cloud",
								)}
							>
								<IconButton
									size="2"
									variant="surface"
									disabled={isLoadingCloud}
									onClick={() => onLoadCloud?.(entry.cloudDocId!)}
									aria-label={t("ttmlChecklist.loadCloudTTML", "Download TTML")}
									style={{
										borderRadius: "8px",
										cursor: "pointer",
										flexShrink: 0,
									}}
								>
									{isLoadingCloud ? (
										<Spinner size="1" />
									) : (
										<CloudArrowDown16Regular />
									)}
								</IconButton>
							</Tooltip>
						)}

						{/* 1-Click Import Lyrics Page (hidden when saved to cloud) */}
						{!entry.cloudDocId && (
							<Tooltip
								content={t(
									"ttmlChecklist.importLyricsTooltip",
									"Open lyrics import & review page for this song",
								)}
							>
								<IconButton
									size="2"
									variant="soft"
									onClick={() => onImportLyrics(entry)}
									aria-label={t("ttmlChecklist.importLyrics", "Import Lyrics")}
									style={{
										borderRadius: "8px",
										cursor: "pointer",
										flexShrink: 0,
									}}
								>
									<ArrowDownload16Regular />
								</IconButton>
							</Tooltip>
						)}

						{/* 1-Click Apple Music TTML (when Spotify ID/link available) */}
						{(entry.source === "spotify" ||
							isSpotifyUrl(String(entry.sourceId || "")) ||
							isSpotifyUrl(String(entry.song || ""))) &&
							onImportAppleTtml && (
								<Tooltip
									content={t(
										"ttmlChecklist.importAppleTtmlTooltip",
										"Import word-synced TTML from Apple Music",
									)}
								>
									<IconButton
										size="2"
										variant="soft"
										color="crimson"
										onClick={() => onImportAppleTtml(entry)}
										aria-label={t(
											"appleTtml.dialogTitle",
											"Import Apple Music TTML",
										)}
										style={{
											borderRadius: "8px",
											cursor: "pointer",
											flexShrink: 0,
										}}
									>
										<MusicNote2Filled style={{ width: 16, height: 16 }} />
									</IconButton>
								</Tooltip>
							)}

						{/* Favorite Button */}
						<Tooltip
							content={
								entry.favorite
									? t("ttmlChecklist.unfavorite", "Remove from favorites")
									: t("ttmlChecklist.favorite", "Add to favorites")
							}
						>
							<IconButton
								size="2"
								variant={entry.favorite ? "solid" : "soft"}
								color={entry.favorite ? "amber" : "gray"}
								onClick={() => onToggleFavorite?.(entry.id)}
								aria-label={
									entry.favorite
										? t("ttmlChecklist.unfavorite", "Remove from favorites")
										: t("ttmlChecklist.favorite", "Add to favorites")
								}
								style={{
									borderRadius: "8px",
									cursor: "pointer",
									flexShrink: 0,
								}}
							>
								{entry.favorite ? (
									<Star16Filled style={{ color: "#f59e0b" }} />
								) : (
									<Star16Regular />
								)}
							</IconButton>
						</Tooltip>

						{/* Done / Reopen Button */}
						<Tooltip
							content={
								entry.completed
									? t("ttmlChecklist.reopen", "Reopen")
									: t("ttmlChecklist.markDone", "Done")
							}
						>
							<IconButton
								size="2"
								variant={entry.completed ? "surface" : "soft"}
								color={entry.completed ? "gray" : "green"}
								onClick={() => onComplete(entry.id, !entry.completed)}
								aria-label={
									entry.completed
										? t("ttmlChecklist.reopen", "Reopen")
										: t("ttmlChecklist.markDone", "Done")
								}
								style={{
									borderRadius: "8px",
									cursor: "pointer",
									flexShrink: 0,
								}}
							>
								{entry.completed ? (
									<Circle16Regular />
								) : (
									<CheckmarkCircle16Filled />
								)}
							</IconButton>
						</Tooltip>

						{showUploadedToDb && (
							<Tooltip
								content={
									entry.uploadedToDatabase
										? t(
												"ttmlChecklist.unmarkUploadedToDb",
												"Mark as not uploaded to database",
											)
										: t(
												"ttmlChecklist.markUploadedToDb",
												"Mark as uploaded to database",
											)
								}
							>
								<IconButton
									size="2"
									variant={entry.uploadedToDatabase ? "solid" : "soft"}
									color={entry.uploadedToDatabase ? "purple" : "gray"}
									onClick={() => onToggleUploadedToDb?.(entry.id)}
									aria-label={
										entry.uploadedToDatabase
											? t(
													"ttmlChecklist.unmarkUploadedToDb",
													"Mark as not uploaded to database",
												)
											: t(
													"ttmlChecklist.markUploadedToDb",
													"Mark as uploaded to database",
												)
									}
									style={{
										borderRadius: "8px",
										cursor: "pointer",
										flexShrink: 0,
									}}
								>
									<Database16Regular />
								</IconButton>
							</Tooltip>
						)}

						<Tooltip
							content={
								entry.sharePublicly
									? t(
											"ttmlChecklist.unmarkSharePublicly",
											"Stop sharing publicly",
										)
									: t(
											"ttmlChecklist.markSharePublicly",
											"Share publicly as planned/in-progress",
										)
							}
						>
							<IconButton
								size="2"
								variant={entry.sharePublicly ? "solid" : "soft"}
								color={entry.sharePublicly ? "indigo" : "gray"}
								onClick={() => onToggleSharePublicly?.(entry.id)}
								aria-label={
									entry.sharePublicly
										? t(
												"ttmlChecklist.unmarkSharePublicly",
												"Stop sharing publicly",
											)
										: t(
												"ttmlChecklist.markSharePublicly",
												"Share publicly as planned/in-progress",
											)
								}
								style={{
									borderRadius: "8px",
									cursor: "pointer",
									flexShrink: 0,
								}}
							>
								<Globe16Regular />
							</IconButton>
						</Tooltip>

						<Tooltip content={t("ttmlChecklist.edit", "Edit checklist item")}>
							<IconButton
								size="2"
								variant="soft"
								color="gray"
								onClick={() => setEditing(true)}
								aria-label={t("ttmlChecklist.edit", "Edit checklist item")}
								style={{
									borderRadius: "8px",
									cursor: "pointer",
									flexShrink: 0,
								}}
							>
								<Edit16Regular />
							</IconButton>
						</Tooltip>
						<Tooltip
							content={t("ttmlChecklist.delete", "Delete checklist item")}
						>
							<IconButton
								size="2"
								variant="soft"
								color="red"
								onClick={() => onDelete(entry.id)}
								aria-label={t("ttmlChecklist.delete", "Delete checklist item")}
								style={{
									borderRadius: "8px",
									cursor: "pointer",
									flexShrink: 0,
								}}
							>
								<Delete16Regular />
							</IconButton>
						</Tooltip>
					</Flex>
				</Flex>

				{((showPlayStats && typeof playCount === "number") ||
					(showWordLineCount && Boolean(wordLineCount)) ||
					Boolean(spicyLyricsApiKey?.trim())) && (
					<Flex
						align="center"
						gap="3"
						wrap="wrap"
						style={{
							marginTop: "8px",
							paddingTop: "6px",
							borderTop: "1px solid var(--gray-a3)",
						}}
					>
						{showPlayStats && typeof playCount === "number" && (
							<Tooltip
								content={t(
									"ttmlChecklist.playStatsTooltip",
									"{count} Spotify plays",
									{ count: playCount.toLocaleString() },
								)}
							>
								<Flex
									align="center"
									gap="1"
									style={{ color: "var(--green-11)" }}
								>
									<TopSpeed16Regular style={{ width: 14, height: 14 }} />
									<Text size="1" weight="medium">
										{formatCompactCount(playCount)}{" "}
										{t("ttmlChecklist.playsLabel", "plays")}
									</Text>
								</Flex>
							</Tooltip>
						)}

						{showWordLineCount && wordLineCount && (
							<Tooltip
								content={t(
									"ttmlChecklist.wordLineCountTooltip",
									"{lines} lines, {words} words",
									{
										lines: wordLineCount.lines,
										words: wordLineCount.words,
									},
								)}
							>
								<Flex
									align="center"
									gap="1"
									style={{ color: "var(--violet-11)" }}
								>
									<List16Regular style={{ width: 14, height: 14 }} />
									<Text size="1" weight="medium">
										{wordLineCount.lines}{" "}
										{t("ttmlChecklist.linesLabel", "lines")} ·{" "}
										{wordLineCount.words}{" "}
										{t("ttmlChecklist.wordsLabel", "words")}
									</Text>
								</Flex>
							</Tooltip>
						)}

						{Boolean(spicyLyricsApiKey?.trim()) && (
							<Flex align="center" gap="2">
								{!spicySyncStatus ? (
									<Button
										size="1"
										variant="soft"
										color="gray"
										disabled={checkingSpicySync}
										onClick={() => void handleCheckSpicySync(false)}
										style={{
											cursor: checkingSpicySync ? "default" : "pointer",
											height: "22px",
										}}
									>
										<Sparkle16Regular style={{ width: 13, height: 13 }} />
										{checkingSpicySync
											? t("ttmlChecklist.checkingWordSync", "Checking...")
											: t("ttmlChecklist.checkWordSync", "Check Word Sync")}
									</Button>
								) : (
									<Flex align="center" gap="1">
										<Sparkle16Regular
											style={{
												width: 14,
												height: 14,
												color:
													spicySyncStatus.state === "synced"
														? "var(--green-11)"
														: spicySyncStatus.state === "line-only"
															? "var(--amber-11)"
															: spicySyncStatus.state === "error"
																? "var(--red-11)"
																: "var(--gray-10)",
											}}
										/>
										<Text
											size="1"
											weight="medium"
											style={{
												color:
													spicySyncStatus.state === "synced"
														? "var(--green-11)"
														: spicySyncStatus.state === "line-only"
															? "var(--amber-11)"
															: spicySyncStatus.state === "error"
																? "var(--red-11)"
																: "var(--gray-10)",
											}}
										>
											{spicySyncStatus.state === "synced"
												? t(
														"ttmlChecklist.spicyWordSynced",
														"Word Synced on Spicy Lyrics",
													)
												: spicySyncStatus.state === "line-only"
													? t(
															"ttmlChecklist.spicyLineOnly",
															"Line Synced only on Spicy Lyrics",
														)
													: spicySyncStatus.state === "static"
														? t(
																"ttmlChecklist.spicyStaticOnly",
																"Static lyrics only on Spicy Lyrics",
															)
														: spicySyncStatus.state === "not-found"
															? t(
																	"ttmlChecklist.spicyNotFound",
																	"No Spicy Lyrics sync yet",
																)
															: spicySyncStatus.message}
										</Text>
										<Tooltip
											content={t(
												"ttmlChecklist.recheckWordSync",
												"Re-check Spicy Lyrics word sync",
											)}
										>
											<IconButton
												size="1"
												variant="ghost"
												color="gray"
												disabled={checkingSpicySync}
												onClick={() => void handleCheckSpicySync(true)}
												aria-label={t(
													"ttmlChecklist.recheckWordSync",
													"Re-check Spicy Lyrics word sync",
												)}
												style={{ cursor: "pointer" }}
											>
												<ArrowSync16Regular style={{ width: 12, height: 12 }} />
											</IconButton>
										</Tooltip>
									</Flex>
								)}
							</Flex>
						)}
					</Flex>
				)}
			</Card>
		);
	},
);

export const TTMLChecklistDialog = () => {
	const { t } = useTranslation();
	const [open, setOpen] = useAtom(ttmlChecklistDialogAtom);
	const [storedEntries, setStoredEntries] = useAtom(ttmlChecklistAtom);
	const checklistShowUploadedToDb = useAtomValue(checklistShowUploadedToDbAtom);
	const checklistShowPlayStats = useAtomValue(checklistShowPlayStatsAtom);
	const checklistShowWordLineCount = useAtomValue(
		checklistShowWordLineCountAtom,
	);
	const spicyLyricsApiKey = useAtomValue(spicyLyricsApiKeyAtom);
	const geniusApiKey = useAtomValue(geniusApiKeyAtom);
	const projectIdentity = useAtomValue(projectIdentityAtom);
	const lyricLines = useAtomValue(lyricLinesAtom);
	const activeProjectStats = useMemo(
		() =>
			checklistShowWordLineCount && lyricLines.lyricLines.length > 0
				? countLinesAndWords(lyricLines.lyricLines)
				: null,
		[checklistShowWordLineCount, lyricLines.lyricLines],
	);
	const autoLoadCloudAudio = useAtomValue(autoLoadCloudAudioAtom);
	const [jooxToken] = useAtom(jooxApiTokenAtom);
	const [audioQuality] = useAtom(jooxAudioQualityAtom);
	const setJooxAudioSearch = useSetAtom(jooxAudioSearchDialogAtom);
	const [showAddForm, setShowAddForm] = useState(false);
	const [filterTab, setFilterTab] = useState<
		"all" | "pending" | "not-started" | "completed" | "favorites" | "uploaded" | "public"
	>("all");
	const [searchQuery, setSearchQuery] = useState("");
	const deferredSearchQuery = useDeferredValue(searchQuery);
	const [sortBy, setSortBy] = useState<
		"default" | "title-asc" | "title-desc" | "artist-asc" | "artist-desc"
	>("default");

	const listScrollRef = useRef<HTMLDivElement>(null);

	const { isLoggedIn, user } = useChecklistSyncStatus();
	const openAccountSettings = useSetAtom(openAccountSettingsAtom);
	const setImportLyricsPrefill = useSetAtom(importLyricsPrefillAtom);
	const setGeniusImportDialog = useSetAtom(geniusImportLyricsDialogAtom);
	const setLyricallyImportDialog = useSetAtom(lyricallyImportLyricsDialogAtom);
	const setLrclibImportDialog = useSetAtom(importFromLRCLIBDialogAtom);
	const setAppleTtmlImportDialog = useSetAtom(appleTtmlImportDialogAtom);

	const [tombstones, setTombstones] = useAtom(checklistDeletedTombstonesAtom);

	const entries = useMemo(
		() => filterTombstonedEntries(normalizeChecklistEntries(storedEntries), tombstones),
		[storedEntries, tombstones],
	);

	useEffect(() => {
		const normalized = normalizeChecklistEntries(storedEntries);
		if (JSON.stringify(normalized) !== JSON.stringify(storedEntries)) {
			setStoredEntries(normalized);
		}
	}, [storedEntries, setStoredEntries]);

	const totalCount = entries.length;
	const completedCount = entries.filter((e) =>
		isChecklistEntryCompleted(e),
	).length;
	const inProgressCount = entries.filter((e) =>
		isChecklistEntryInProgress(e),
	).length;
	const notStartedCount = entries.filter((e) =>
		isChecklistEntryNotStarted(e),
	).length;
	const favoritesCount = entries.filter((e) => e.favorite).length;
	const uploadedCount = entries.filter((e) => e.uploadedToDatabase).length;
	const publicSharedCount = entries.filter((e) => e.sharePublicly).length;
	const pendingCount = inProgressCount;
	const progressPercent =
		totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
	const progressColor = getProgressBadgeColor(progressPercent);

	const filteredEntries = useMemo(() => {
		let result = [...entries];
		if (filterTab === "pending") {
			result = result.filter((e) => isChecklistEntryInProgress(e));
		} else if (filterTab === "not-started") {
			result = result.filter((e) => isChecklistEntryNotStarted(e));
		} else if (filterTab === "completed") {
			result = result.filter((e) => isChecklistEntryCompleted(e));
		} else if (filterTab === "favorites") {
			result = result.filter((e) => Boolean(e.favorite));
		} else if (filterTab === "uploaded") {
			result = result.filter((e) => Boolean(e.uploadedToDatabase));
		} else if (filterTab === "public") {
			result = result.filter((e) => Boolean(e.sharePublicly));
		}

		const q = deferredSearchQuery.toLowerCase().trim();
		if (q) {
			result = result.filter(
				(e) =>
					e.song.toLowerCase().includes(q) ||
					e.artist.toLowerCase().includes(q) ||
					(e.album && e.album.toLowerCase().includes(q)) ||
					e.notes.toLowerCase().includes(q),
			);
		}

		if (sortBy === "title-asc") {
			result.sort((a, b) => (a.song || "").localeCompare(b.song || ""));
		} else if (sortBy === "title-desc") {
			result.sort((a, b) => (b.song || "").localeCompare(a.song || ""));
		} else if (sortBy === "artist-asc") {
			result.sort(
				(a, b) =>
					(a.artist || "zzz").localeCompare(b.artist || "zzz") ||
					(a.song || "").localeCompare(b.song || ""),
			);
		} else if (sortBy === "artist-desc") {
			result.sort(
				(a, b) =>
					(b.artist || "").localeCompare(a.artist || "") ||
					(b.song || "").localeCompare(a.song || ""),
			);
		}

		return result;
	}, [entries, filterTab, deferredSearchQuery, sortBy]);

	const save = useCallback(
		(nextEntries: TTMLChecklistEntry[]) => {
			setStoredEntries(nextEntries);
		},
		[setStoredEntries],
	);

	const handleComplete = useCallback(
		(id: string, completed: boolean) => {
			setStoredEntries((prev) =>
				setChecklistEntryCompleted(prev, id, completed),
			);
		},
		[setStoredEntries],
	);

	const handleToggleFavorite = useCallback(
		(id: string) => {
			setStoredEntries((prev) => toggleChecklistEntryFavorite(prev, id));
		},
		[setStoredEntries],
	);

	const handleToggleUploadedToDb = useCallback(
		(id: string) => {
			setStoredEntries((prev) => toggleChecklistEntryUploadedToDb(prev, id));
		},
		[setStoredEntries],
	);

	const handleToggleSharePublicly = useCallback(
		(id: string) => {
			setStoredEntries((prev) => toggleChecklistEntrySharePublicly(prev, id));
		},
		[setStoredEntries],
	);

	const handleDelete = useCallback(
		(id: string) => {
			const target = storedEntries.find(
				(e) => e.id === id || e.cloudDocId === id,
			);
			const nextEntries = deleteChecklistEntry(storedEntries, id);
			setStoredEntries(nextEntries);

			if (target) {
				const nextTombstones = addEntryToTombstones(target, tombstones);
				setTombstones(nextTombstones);

				if (user?.uid) {
					void saveChecklistToCloud(nextEntries, user.uid, nextTombstones);
				}
			}
		},
		[storedEntries, setStoredEntries, tombstones, setTombstones, user?.uid],
	);

	const handleEdit = useCallback(
		(id: string, input: TTMLChecklistEntryInput) => {
			setStoredEntries((prev) => updateChecklistEntry(prev, id, input));
		},
		[setStoredEntries],
	);

	const [showAlbumImport, setShowAlbumImport] = useState(false);

	const handleImportAlbumTracks = useCallback(
		(albumTracks: AlbumTrackItem[]) => {
			if (!albumTracks.length) return;

			let nextList = [...entries];
			let nextTombstones = tombstones;
			for (const t of albumTracks) {
				nextTombstones = clearEntryFromTombstones(
					{ song: t.song, artist: t.artist },
					nextTombstones,
				);
				nextList = addChecklistEntry(nextList, {
					song: t.song,
					artist: t.artist,
					album: t.album,
					coverArt: t.coverArt,
					source: t.source,
					sourceId: t.sourceId,
				});
			}
			setTombstones(nextTombstones);
			save(nextList);
		},
		[entries, save, tombstones, setTombstones],
	);

	const { openFile } = useFileOpener();
	const [loadingCloudDocId, setLoadingCloudDocId] = useState<string | null>(
		null,
	);

	const handleLoadCloudTTML = useCallback(
		async (docId: string) => {
			try {
				setLoadingCloudDocId(docId);
				const cloudDoc = await loadTTMLFromCloud(docId);
				const file = new File(
					[cloudDoc.rawTTML],
					`${cloudDoc.title || "lyric"}.ttml`,
					{ type: "application/xml" },
				);
				await openFile(file);

				setOpen(false);
				toast.success(
					t("cloud.openedSuccess", 'Loaded "{title}" from Cloud', {
						title: cloudDoc.title || "Untitled",
					}),
				);

				if (autoLoadCloudAudio) {
					(async () => {
						// 1. Check if audio file still exists in original location on disk or computer
						let audioLoaded = await tryReloadAudioFromComputer({
							audioPath: cloudDoc.audioPath,
							audioFileName: cloudDoc.audioFileName,
							title: cloudDoc.title,
							artist: cloudDoc.artist,
						});

						// 2. Only if not found locally, try downloading attached audio from cloud storage
						if (!audioLoaded && (cloudDoc.audioUrl || cloudDoc.audioStoragePath)) {
							let audioToastId: any = null;
							try {
								audioToastId = toast.loading(
									t(
										"cloud.loadingAudio",
										'Loading audio for "{title}"…',
										{
											title: cloudDoc.title || "song",
										},
									),
									{
										autoClose: false,
										closeButton: false,
										closeOnClick: false,
									},
								);
								const audioBlob = await downloadCloudAudio(
									cloudDoc.audioUrl,
									cloudDoc.audioStoragePath,
								);
								const audioFileName =
									cloudDoc.audioFileName || `${cloudDoc.title || "audio"}.mp3`;
								const audioFile = new File([audioBlob], audioFileName, {
									type: audioBlob.type || "audio/mpeg",
								});
								await audioEngine.loadMusic(audioFile);
								audioLoaded = true;
								if (audioToastId) {
									toast.update(audioToastId, {
										render: t(
											"cloud.audioAutoLoaded",
											'Loaded attached audio for "{title}"',
											{ title: cloudDoc.title || "Untitled" },
										),
										type: "success",
										isLoading: false,
										autoClose: 3000,
										closeButton: true,
										closeOnClick: true,
									});
								}
							} catch (audioErr) {
								console.warn(
									"Checklist cloud audio auto-load failed:",
									audioErr,
								);
								if (audioToastId) toast.dismiss(audioToastId);
							}
						}

						// 3. If audio still was not found locally or in cloud storage, fetch matching audio from online APIs
						if (!audioLoaded && (cloudDoc.title || cloudDoc.artist)) {
							let streamToastId: any = null;
							try {
								streamToastId = toast.loading(
									t(
										"joox.downloadingAudio",
										'[Beta] Downloading audio for "{title}"…',
										{ title: cloudDoc.title || "song" },
									),
									{
										autoClose: false,
										closeButton: false,
										closeOnClick: false,
									},
								);
								const result = await JooxApi.searchAndGetAudio(
									cloudDoc.title || "",
									cloudDoc.artist || "",
									jooxToken,
									audioQuality,
								);
								if (result?.audioBlob) {
									const audioFile = new File(
										[result.audioBlob],
										result.fileName || `${cloudDoc.title || "audio"}.mp3`,
										{ type: result.audioBlob.type || "audio/mpeg" },
									);
									(audioFile as any).isAutoDownloaded = true;
									await audioEngine.loadMusic(audioFile, false, true);
									audioLoaded = true;
									if (streamToastId) {
										toast.update(streamToastId, {
											render: t(
												"joox.audioLoaded",
												'Loaded audio for "{title}"',
												{
													title: cloudDoc.title || "song",
												},
											),
											type: "success",
											isLoading: false,
											autoClose: 3000,
											closeButton: true,
											closeOnClick: true,
										});
									}
								} else {
									if (streamToastId) toast.dismiss(streamToastId);
									setJooxAudioSearch({
										open: true,
										title: cloudDoc.title || "",
										artist: cloudDoc.artist || "",
									});
								}
							} catch (apiErr) {
								console.warn("Failed to auto-fetch audio from API:", apiErr);
								if (streamToastId) toast.dismiss(streamToastId);
								setJooxAudioSearch({
									open: true,
									title: cloudDoc.title || "",
									artist: cloudDoc.artist || "",
								});
							}
						}
					})();
				}
			} catch (err) {
				console.error("Failed to load cloud TTML from checklist:", err);
				toast.error((err as Error)?.message || "Failed to load cloud TTML.");
			} finally {
				setLoadingCloudDocId(null);
			}
		},
		[openFile, setOpen, t],
	);

	const handleImportLyricsForEntry = useCallback(
		(entry: TTMLChecklistEntry) => {
			const source =
				entry.source === "lrclib"
					? "lrclib"
					: entry.source === "lyrically"
						? "lyrically"
						: "genius";
			const titleQuery = String(
				entry.artist ? `${entry.artist} - ${entry.song}` : entry.song || "",
			).trim();

			setImportLyricsPrefill({
				source,
				track: {
					id: entry.sourceId ? String(entry.sourceId) : undefined,
					name: entry.song,
					artist: entry.artist,
					album: entry.album,
					cover: entry.coverArt,
				},
				query: titleQuery,
			});

			// Open target provider dialog
			if (source === "lrclib") {
				setLrclibImportDialog(true);
			} else if (source === "lyrically") {
				setLyricallyImportDialog(true);
			} else {
				setGeniusImportDialog(true);
			}

			// Close checklist so user sees the import review page immediately
			setOpen(false);
		},
		[
			setImportLyricsPrefill,
			setLrclibImportDialog,
			setLyricallyImportDialog,
			setGeniusImportDialog,
			setOpen,
		],
	);

	const handleImportAppleTtmlForEntry = useCallback(
		(entry: TTMLChecklistEntry) => {
			const rawCandidate =
				(entry.source === "spotify" ? String(entry.sourceId) : undefined) ||
				(isSpotifyUrl(String(entry.sourceId || ""))
					? String(entry.sourceId)
					: undefined) ||
				(isSpotifyUrl(String(entry.song || ""))
					? String(entry.song)
					: undefined) ||
				String(entry.sourceId || "") ||
				"";
			const spotifyId = extractSpotifyTrackId(rawCandidate);

			setImportLyricsPrefill({
				source: "apple-ttml",
				track: {
					id: spotifyId,
					name: entry.song,
					artist: entry.artist,
					album: entry.album,
					cover: entry.coverArt,
				},
				query: spotifyId,
			});

			setAppleTtmlImportDialog(true);
			setOpen(false);
		},
		[setImportLyricsPrefill, setAppleTtmlImportDialog, setOpen],
	);

	const [isExporting, setIsExporting] = useState(false);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const handleExportChecklist = async () => {
		if (entries.length === 0) {
			toast.info(t("ttmlChecklist.emptyExport", "Checklist is empty."));
			return;
		}
		try {
			setIsExporting(true);
			const saved = await exportChecklistToFile(entries);
			if (saved !== null) {
				toast.success(
					t("ttmlChecklist.exportSuccess", "Checklist exported successfully!"),
				);
			}
		} catch (e) {
			console.error("Failed to export checklist:", e);
			toast.error(
				t("ttmlChecklist.exportError", "Failed to export checklist file."),
			);
		} finally {
			setIsExporting(false);
		}
	};

	const handleImportFileChange = async (
		e: React.ChangeEvent<HTMLInputElement>,
	) => {
		const file = e.target.files?.[0];
		if (!file) return;
		try {
			const text = await file.text();
			const imported = parseChecklistJson(text);
			if (imported.length === 0) {
				toast.error(
					t(
						"ttmlChecklist.invalidJson",
						"Invalid or empty checklist JSON file.",
					),
				);
				return;
			}
			// Merge imported items with existing items without duplicates by song+artist or ID
			const existingIds = new Set(entries.map((item) => item.id));
			const newItems = imported.filter((item) => !existingIds.has(item.id));
			const merged = normalizeChecklistEntries([...entries, ...newItems]);
			save(merged);
			toast.success(
				t(
					"ttmlChecklist.importSuccess",
					"Imported {count} songs into checklist!",
					{ count: newItems.length || imported.length },
				),
			);
		} catch (err) {
			console.error("Failed to parse imported file:", err);
			toast.error(
				t("ttmlChecklist.importError", "Failed to read checklist file."),
			);
		} finally {
			if (fileInputRef.current) fileInputRef.current.value = "";
		}
	};

	return (
		<Dialog.Root open={open} onOpenChange={setOpen}>
			<Dialog.Content
				aria-describedby={undefined}
				onOpenAutoFocus={(e) => e.preventDefault()}
				style={{
					maxWidth: 1000,
					width: "min(1000px, 96vw)",
					height: "640px",
					maxHeight: "88vh",
					borderRadius: "var(--global-radius, 16px)",
					display: "flex",
					flexDirection: "column",
					backgroundColor:
						"var(--dialog-bg, var(--color-panel-solid, rgba(22, 22, 22, 0.98)))",
					border:
						"var(--global-border-width, 1px) solid var(--dialog-border, var(--gray-a4))",
					boxShadow:
						"0 24px 60px rgba(0, 0, 0, calc(0.45 * var(--shadow-intensity, 1)))",
				}}
			>
				<input
					type="file"
					ref={fileInputRef}
					accept=".json,application/json"
					style={{ display: "none" }}
					onChange={handleImportFileChange}
				/>
				<Dialog.Title style={{ flexShrink: 0 }}>
					<Flex justify="between" align="center" gap="3" wrap="wrap">
						<Flex align="center" gap="3">
							<Box
								style={{
									width: "48px",
									height: "48px",
									borderRadius: "50%",
									backgroundColor: "var(--accent-a3)",
									color: "var(--accent-9)",
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
									flexShrink: 0,
								}}
							>
								<ClipboardTaskListLtrFilled style={{ width: 28, height: 28 }} />
							</Box>
							<Flex direction="column" gap="0">
								<Text size="5" weight="bold">
									{t("ttmlChecklist.title", "TTML Checklist")}
								</Text>
								<Text size="1" color="gray">
									{t(
										"ttmlChecklist.description",
										"Keep track of songs, cover art, and ideas you want to sync.",
									)}
								</Text>
							</Flex>
						</Flex>

						<Flex
							align="center"
							gap="2"
							wrap="nowrap"
							style={{ flexShrink: 0 }}
						>
							{/* Export / Download File Button */}
							<Tooltip
								content={t(
									"ttmlChecklist.downloadJson",
									"Download / Export JSON",
								)}
							>
								<IconButton
									size="2"
									variant="surface"
									color="gray"
									disabled={isExporting}
									onClick={handleExportChecklist}
									style={{
										height: "32px",
										width: "32px",
										borderRadius: "8px",
										cursor: "pointer",
									}}
									aria-label={t(
										"ttmlChecklist.downloadJson",
										"Download / Export JSON",
									)}
								>
									<DocumentArrowDown16Regular
										style={{ width: "18px", height: "18px" }}
									/>
								</IconButton>
							</Tooltip>

							{/* Import File Button */}
							<Tooltip
								content={t("ttmlChecklist.importJson", "Import JSON file")}
							>
								<IconButton
									size="2"
									variant="surface"
									color="gray"
									onClick={() => fileInputRef.current?.click()}
									style={{
										height: "32px",
										width: "32px",
										borderRadius: "8px",
										cursor: "pointer",
									}}
									aria-label={t("ttmlChecklist.importJson", "Import JSON file")}
								>
									<DocumentArrowUp16Regular
										style={{ width: "18px", height: "18px" }}
									/>
								</IconButton>
							</Tooltip>

							{/* Stats & Profiles Web Button */}
							<Tooltip
								content={t(
									"ttmlChecklist.statsAndProfiles",
									"View Community Stats & Creator Profiles on Web",
								)}
							>
								<Button
									size="2"
									variant="surface"
									color="purple"
									onClick={() =>
										openExternal("https://ttml.bobjoerules.com/#stats")
									}
									style={{
										height: "32px",
										borderRadius: "8px",
										cursor: "pointer",
										marginLeft: "4px",
									}}
									aria-label={t(
										"ttmlChecklist.statsAndProfiles",
										"Stats & Profiles",
									)}
								>
									<DataUsage20Regular
										style={{ width: "16px", height: "16px" }}
									/>
									{t("ttmlChecklist.statsAndProfilesShort", "Stats")}
								</Button>
							</Tooltip>

							{/* Import Album Button */}
							<Tooltip
								content={t(
									"ttmlChecklist.importAlbumTooltip",
									"Import full album from Genius or Spotify",
								)}
							>
								<Button
									size="2"
									variant="surface"
									color="gray"
									onClick={() => setShowAlbumImport(true)}
									style={{
										height: "32px",
										borderRadius: "8px",
										cursor: "pointer",
										marginLeft: "4px",
									}}
									aria-label={t("ttmlChecklist.importAlbum", "Import Album")}
								>
									<Album20Regular style={{ width: "16px", height: "16px" }} />
									{t("ttmlChecklist.importAlbum", "Import Album")}
								</Button>
							</Tooltip>

							{/* Add New Song Button */}
							<Button
								size="2"
								variant={showAddForm ? "soft" : "solid"}
								color={showAddForm ? "gray" : undefined}
								onClick={() => setShowAddForm((prev) => !prev)}
								style={{
									height: "32px",
									borderRadius: "8px",
									cursor: "pointer",
									marginLeft: "4px",
								}}
							>
								{showAddForm ? <Dismiss16Regular /> : <Add16Regular />}
								{showAddForm
									? t("ttmlChecklist.cancel", "Cancel")
									: t("ttmlChecklist.newItem", "New Song")}
							</Button>
						</Flex>
					</Flex>
				</Dialog.Title>

				{/* Body Content */}
				{showAddForm ? (
					/* New Entry Form View */
					<Box
						style={{
							flex: 1,
							minHeight: 0,
							overflowY: "auto",
							marginTop: "8px",
						}}
					>
						<EntryForm
							onCancel={() => setShowAddForm(false)}
							onSubmit={(input) => {
								setTombstones((prev) =>
									clearEntryFromTombstones(
										{ song: input.song, artist: input.artist },
										prev,
									),
								);
								save(addChecklistEntry(entries, input));
								setShowAddForm(false);
							}}
						/>
					</Box>
				) : (
					/* Checklist List View */
					<Flex
						direction="column"
						style={{ flex: 1, minHeight: 0, marginTop: "8px" }}
					>
						{/* Progress summary banner */}
						{totalCount > 0 && (
							<Card
								variant="surface"
								style={{
									padding: "12px 16px",
									marginBottom: "12px",
									borderRadius: "12px",
									border: "1px solid var(--gray-a4)",
									boxShadow: "none",
									background:
										"linear-gradient(135deg, var(--gray-a3) 0%, var(--gray-a2) 100%)",
									flexShrink: 0,
								}}
							>
								<Flex justify="between" align="center" mb="2">
									<Flex align="center" gap="2">
										<Text size="2" weight="bold">
											{completedCount} / {totalCount}{" "}
											{t("ttmlChecklist.completed", "Completed")}
										</Text>
										<Badge
											size="1"
											color={progressColor}
											variant="solid"
											style={{
												borderRadius: "10px",
												padding: "1px 8px",
												fontWeight: 600,
												display: "inline-flex",
												alignItems: "center",
												gap: "3px",
											}}
										>
											{progressPercent === 100 && (
												<CheckmarkCircle16Filled
													style={{ width: 12, height: 12 }}
												/>
											)}
											{progressPercent}%
										</Badge>
									</Flex>
									<Flex align="center" gap="3">
										<Flex align="center" gap="1">
											<span
												style={{
													width: 6,
													height: 6,
													borderRadius: "50%",
													backgroundColor: "var(--amber-9)",
												}}
											/>
											<Text size="1" color="gray">
												{inProgressCount}{" "}
												{t("ttmlChecklist.pending", "In Progress")}
											</Text>
										</Flex>
										<Flex align="center" gap="1">
											<span
												style={{
													width: 6,
													height: 6,
													borderRadius: "50%",
													backgroundColor: "var(--gray-9)",
												}}
											/>
											<Text size="1" color="gray">
												{notStartedCount}{" "}
												{t("ttmlChecklist.notStarted", "Not Started")}
											</Text>
										</Flex>
										<Flex align="center" gap="1">
											<span
												style={{
													width: 6,
													height: 6,
													borderRadius: "50%",
													backgroundColor: "var(--green-9)",
												}}
											/>
											<Text size="1" color="gray">
												{completedCount} {t("ttmlChecklist.completed", "Done")}
											</Text>
										</Flex>
									</Flex>
								</Flex>
								<Progress
									value={progressPercent}
									color={progressColor}
									size="2"
									style={{ borderRadius: "6px" }}
								/>
							</Card>
						)}

						{/* Search, Sort & Filter Controls */}
						<Flex
							gap="2"
							mb="3"
							align="center"
							wrap="wrap"
							style={{ flexShrink: 0 }}
						>
							<Box style={{ flex: 1, minWidth: "160px" }}>
								<TextField.Root
									size="2"
									placeholder={t(
										"ttmlChecklist.searchPlaceholder",
										"Search songs, artists, albums, or notes...",
									)}
									value={searchQuery}
									onChange={(e) => setSearchQuery(e.currentTarget.value)}
									style={{ borderRadius: "8px" }}
								>
									<TextField.Slot>
										<Search16Regular style={{ color: "var(--gray-9)" }} />
									</TextField.Slot>
									{searchQuery && (
										<TextField.Slot>
											<IconButton
												size="1"
												variant="ghost"
												color="gray"
												onClick={() => setSearchQuery("")}
											>
												<Dismiss16Regular />
											</IconButton>
										</TextField.Slot>
									)}
								</TextField.Root>
							</Box>

							{/* Sort Selector */}
							<Select.Root
								value={sortBy}
								onValueChange={(val) => setSortBy(val as typeof sortBy)}
								size="2"
							>
								<Select.Trigger
									style={{ borderRadius: "8px" }}
									placeholder={t("ttmlChecklist.sortBy", "Sort")}
								/>
								<Select.Content>
									<Select.Item value="default">
										{t("ttmlChecklist.sortDefault", "Recently Added")}
									</Select.Item>
									<Select.Item value="title-asc">
										{t("ttmlChecklist.sortTitleAsc", "Title (A–Z)")}
									</Select.Item>
									<Select.Item value="title-desc">
										{t("ttmlChecklist.sortTitleDesc", "Title (Z–A)")}
									</Select.Item>
									<Select.Item value="artist-asc">
										{t("ttmlChecklist.sortArtistAsc", "Artist (A–Z)")}
									</Select.Item>
									<Select.Item value="artist-desc">
										{t("ttmlChecklist.sortArtistDesc", "Artist (Z–A)")}
									</Select.Item>
								</Select.Content>
							</Select.Root>

							{/* Status Filter Tabs as Icons with Active Indicator Bar */}
							<Flex
								align="center"
								style={{
									position: "relative",
									backgroundColor: "var(--gray-a3)",
									borderRadius: "10px",
									padding: "2px",
									border: "1px solid var(--gray-a4)",
									gap: "2px",
								}}
							>
								<Tooltip
									content={`${t("ttmlChecklist.all", "All")} (${totalCount})`}
								>
									<button
										type="button"
										onClick={() => setFilterTab("all")}
										style={{
											position: "relative",
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
											padding: "6px 12px 9px 12px",
											borderRadius: "8px",
											border: "none",
											background:
												filterTab === "all"
													? "var(--color-surface)"
													: "transparent",
											color:
												filterTab === "all"
													? "var(--accent-11)"
													: "var(--gray-10)",
											cursor: "pointer",
											transition: "all 0.15s ease",
											boxShadow:
												filterTab === "all"
													? "0 1px 3px rgba(0, 0, 0, 0.2)"
													: "none",
										}}
									>
										<List16Regular style={{ width: 16, height: 16 }} />
										{filterTab === "all" && (
											<span
												style={{
													position: "absolute",
													bottom: "3px",
													left: "6px",
													right: "6px",
													height: "2.5px",
													borderRadius: "2px",
													backgroundColor: "var(--accent-9)",
													boxShadow: "0 0 6px var(--accent-9)",
												}}
											/>
										)}
									</button>
								</Tooltip>

								<Tooltip
									content={`${t("ttmlChecklist.pending", "In Progress")} (${inProgressCount})`}
								>
									<button
										type="button"
										onClick={() => setFilterTab("pending")}
										style={{
											position: "relative",
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
											padding: "6px 12px 9px 12px",
											borderRadius: "8px",
											border: "none",
											background:
												filterTab === "pending"
													? "var(--color-surface)"
													: "transparent",
											color:
												filterTab === "pending"
													? "var(--amber-11)"
													: "var(--gray-10)",
											cursor: "pointer",
											transition: "all 0.15s ease",
											boxShadow:
												filterTab === "pending"
													? "0 1px 3px rgba(0, 0, 0, 0.2)"
													: "none",
										}}
									>
										<Timer16Regular style={{ width: 16, height: 16 }} />
										{filterTab === "pending" && (
											<span
												style={{
													position: "absolute",
													bottom: "3px",
													left: "6px",
													right: "6px",
													height: "2.5px",
													borderRadius: "2px",
													backgroundColor: "var(--amber-9)",
													boxShadow: "0 0 6px var(--amber-9)",
												}}
											/>
										)}
									</button>
								</Tooltip>

								<Tooltip
									content={`${t("ttmlChecklist.notStarted", "Not Started")} (${notStartedCount})`}
								>
									<button
										type="button"
										onClick={() => setFilterTab("not-started")}
										style={{
											position: "relative",
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
											padding: "6px 12px 9px 12px",
											borderRadius: "8px",
											border: "none",
											background:
												filterTab === "not-started"
													? "var(--color-surface)"
													: "transparent",
											color:
												filterTab === "not-started"
													? "var(--gray-12)"
													: "var(--gray-10)",
											cursor: "pointer",
											transition: "all 0.15s ease",
											boxShadow:
												filterTab === "not-started"
													? "0 1px 3px rgba(0, 0, 0, 0.2)"
													: "none",
										}}
									>
										<Circle16Regular style={{ width: 16, height: 16 }} />
										{filterTab === "not-started" && (
											<span
												style={{
													position: "absolute",
													bottom: "3px",
													left: "6px",
													right: "6px",
													height: "2.5px",
													borderRadius: "2px",
													backgroundColor: "var(--gray-9)",
													boxShadow: "0 0 6px var(--gray-9)",
												}}
											/>
										)}
									</button>
								</Tooltip>

								<Tooltip
									content={`${t("ttmlChecklist.completed", "Completed")} (${completedCount})`}
								>
									<button
										type="button"
										onClick={() => setFilterTab("completed")}
										style={{
											position: "relative",
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
											padding: "6px 12px 9px 12px",
											borderRadius: "8px",
											border: "none",
											background:
												filterTab === "completed"
													? "var(--color-surface)"
													: "transparent",
											color:
												filterTab === "completed"
													? "var(--green-11)"
													: "var(--gray-10)",
											cursor: "pointer",
											transition: "all 0.15s ease",
											boxShadow:
												filterTab === "completed"
													? "0 1px 3px rgba(0, 0, 0, 0.2)"
													: "none",
										}}
									>
										<CheckmarkCircle16Filled
											style={{ width: 16, height: 16 }}
										/>
										{filterTab === "completed" && (
											<span
												style={{
													position: "absolute",
													bottom: "3px",
													left: "6px",
													right: "6px",
													height: "2.5px",
													borderRadius: "2px",
													backgroundColor: "var(--green-9)",
													boxShadow: "0 0 6px var(--green-9)",
												}}
											/>
										)}
									</button>
								</Tooltip>
								<Tooltip
									content={`${t("ttmlChecklist.favorites", "Favorites")} (${favoritesCount})`}
								>
									<button
										type="button"
										onClick={() => setFilterTab("favorites")}
										style={{
											position: "relative",
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
											padding: "6px 12px 9px 12px",
											borderRadius: "8px",
											border: "none",
											background:
												filterTab === "favorites"
													? "var(--color-surface)"
													: "transparent",
											color:
												filterTab === "favorites"
													? "var(--amber-11)"
													: "var(--gray-10)",
											cursor: "pointer",
											transition: "all 0.15s ease",
											boxShadow:
												filterTab === "favorites"
													? "0 1px 3px rgba(0, 0, 0, 0.2)"
													: "none",
										}}
									>
										<Star16Filled style={{ width: 16, height: 16 }} />
										{filterTab === "favorites" && (
											<span
												style={{
													position: "absolute",
													bottom: "3px",
													left: "6px",
													right: "6px",
													height: "2.5px",
													borderRadius: "2px",
													backgroundColor: "var(--amber-9)",
													boxShadow: "0 0 6px var(--amber-9)",
												}}
											/>
										)}
									</button>
								</Tooltip>
								{checklistShowUploadedToDb && (
									<Tooltip
										content={`${t("ttmlChecklist.uploadedTab", "Uploaded to Database")} (${uploadedCount})`}
									>
										<button
											type="button"
											onClick={() => setFilterTab("uploaded")}
											style={{
												position: "relative",
												display: "flex",
												alignItems: "center",
												justifyContent: "center",
												padding: "6px 12px 9px 12px",
												borderRadius: "8px",
												border: "none",
												background:
													filterTab === "uploaded"
														? "var(--color-surface)"
														: "transparent",
												color:
													filterTab === "uploaded"
														? "var(--purple-11)"
														: "var(--gray-10)",
												cursor: "pointer",
												transition: "all 0.15s ease",
												boxShadow:
													filterTab === "uploaded"
														? "0 1px 3px rgba(0, 0, 0, 0.2)"
														: "none",
											}}
										>
											<Database16Regular style={{ width: 16, height: 16 }} />
											{filterTab === "uploaded" && (
												<span
													style={{
														position: "absolute",
														bottom: "3px",
														left: "6px",
														right: "6px",
														height: "2.5px",
														borderRadius: "2px",
														backgroundColor: "var(--purple-9)",
														boxShadow: "0 0 6px var(--purple-9)",
													}}
												/>
											)}
										</button>
									</Tooltip>
								)}
								<Tooltip
									content={`${t("ttmlChecklist.publicTab", "Publicly Shared")} (${publicSharedCount})`}
								>
									<button
										type="button"
										onClick={() => setFilterTab("public")}
										style={{
											position: "relative",
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
											padding: "6px 12px 9px 12px",
											borderRadius: "8px",
											border: "none",
											background:
												filterTab === "public"
													? "var(--color-surface)"
													: "transparent",
											color:
												filterTab === "public"
													? "var(--indigo-11)"
													: "var(--gray-10)",
											cursor: "pointer",
											transition: "all 0.15s ease",
											boxShadow:
												filterTab === "public"
													? "0 1px 3px rgba(0, 0, 0, 0.2)"
													: "none",
										}}
									>
										<Globe16Regular style={{ width: 16, height: 16 }} />
										{filterTab === "public" && (
											<span
												style={{
													position: "absolute",
													bottom: "3px",
													left: "6px",
													right: "6px",
													height: "2.5px",
													borderRadius: "2px",
													backgroundColor: "var(--indigo-9)",
													boxShadow: "0 0 6px var(--indigo-9)",
												}}
											/>
										)}
									</button>
								</Tooltip>
							</Flex>
						</Flex>

						{/* Items List */}
						<Box
							ref={listScrollRef}
							style={{
								flex: 1,
								minHeight: 0,
								overflowY: "auto",
								overflowX: "hidden",
								paddingRight: "6px",
							}}
						>
							{filteredEntries.length === 0 ? (
								<Card
									variant="surface"
									style={{
										padding: "36px 20px",
										textAlign: "center",
										borderRadius: "12px",
										border: "1px dashed var(--gray-a5)",
										backgroundColor: "var(--gray-a2)",
									}}
								>
									<Flex direction="column" align="center" gap="2">
										<MusicNote2Filled
											style={{
												width: 32,
												height: 32,
												color: "var(--gray-7)",
											}}
										/>
										<Text size="2" color="gray">
											{searchQuery || filterTab !== "all"
												? t(
														"ttmlChecklist.noMatch",
														"No checklist items match your search or filter.",
													)
												: t(
														"ttmlChecklist.empty",
														"No items yet. Add a song or import from the current project!",
													)}
										</Text>
									</Flex>
								</Card>
							) : (
								<ViewportList
									viewportRef={listScrollRef}
									items={filteredEntries}
									overscan={8}
								>
									{(entry) => {
										const isCurrentSong =
											checklistShowWordLineCount &&
											projectIdentity.name &&
											entry.song.toLowerCase().trim() ===
												projectIdentity.name.toLowerCase().trim() &&
											(!projectIdentity.artist ||
												entry.artist.toLowerCase().trim() ===
													projectIdentity.artist.toLowerCase().trim());
										const activeStats = isCurrentSong ? activeProjectStats : null;
										return (
											<ChecklistEntryCard
												key={entry.id}
												entry={entry}
												showUploadedToDb={checklistShowUploadedToDb}
												showPlayStats={checklistShowPlayStats}
												showWordLineCount={checklistShowWordLineCount}
												activeProjectStats={activeStats}
												spicyLyricsApiKey={spicyLyricsApiKey}
												geniusApiKey={geniusApiKey}
												onToggleUploadedToDb={handleToggleUploadedToDb}
												onComplete={handleComplete}
												onDelete={handleDelete}
												onEdit={handleEdit}
												onImportLyrics={handleImportLyricsForEntry}
												onImportAppleTtml={handleImportAppleTtmlForEntry}
												onLoadCloud={handleLoadCloudTTML}
												isLoadingCloud={loadingCloudDocId === entry.cloudDocId}
												onToggleFavorite={handleToggleFavorite}
												onToggleSharePublicly={handleToggleSharePublicly}
											/>
										);
									}}
								</ViewportList>
							)}
						</Box>
					</Flex>
				)}
			</Dialog.Content>

			<ImportAlbumModal
				open={showAlbumImport}
				onOpenChange={setShowAlbumImport}
				onImportTracks={handleImportAlbumTracks}
			/>
		</Dialog.Root>
	);
};

export default TTMLChecklistDialog;
