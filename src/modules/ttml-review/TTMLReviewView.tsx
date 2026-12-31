import {
	ArrowClockwise16Regular,
	ArrowDownload16Regular,
	Bot16Regular,
	ChevronDown12Regular,
	Copy16Regular,
	Delete16Regular,
	DismissRegular,
	Edit16Regular,
	Flag20Regular,
	FolderOpen16Regular,
	History16Regular,
	Play12Filled,
	Save16Regular,
	Sparkle16Regular,
	Warning16Filled,
	ZoomIn16Regular,
	ZoomOut16Regular,
} from "@fluentui/react-icons";
import {
	Badge,
	Box,
	Button,
	Card,
	Dialog,
	DropdownMenu,
	Flex,
	Heading,
	IconButton,
	ScrollArea,
	Switch,
	Text,
	TextField,
	Tooltip,
} from "@radix-ui/themes";
import { useAtom, useAtomValue, useSetAtom, useStore } from "jotai";
import { type FC, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { audioEngine } from "$/modules/audio/audio-engine";
import {
	audioPlayingAtom,
	currentTimeAtom,
} from "$/modules/audio/states";
import { jooxAudioSearchDialogAtom } from "$/states/dialogs.ts";
import { downloadTrackWithYtDlp } from "$/modules/downloader/download-helper";
import { JooxApi } from "$/modules/joox/api/client";
import {
	jooxAudioQualityAtom,
	lyricImportAudioSourceAtom,
	lyricImportYtDlpFormatAtom,
} from "$/modules/settings/states";
import { parseLyric as parseTTML } from "$/modules/project/logic/ttml-parser";
import { ResizablePanel } from "$/components/ResizablePanel";
import { PreviewModeSwitcher } from "$/components/PreviewModeSwitcher";
import { AiSidebar } from "$/modules/ai-sidebar/AiSidebar";
import type { AiCheckIssue } from "$/modules/ai-sidebar/logic";
import type { TTMLLyric } from "$/types/ttml";
import {
	lyricLinesAtom,
	saveFileNameAtom,
	selectedLinesAtom,
	ToolMode,
	toolModeAtom,
} from "$/states/main";
import { FlagEditSheet } from "./components/FlagEditSheet";
import {
	ttmlReviewCacheAudioAtom,
	ttmlReviewFlagsAtom,
	ttmlReviewIncludeLineNumbersAtom,
	ttmlReviewPreviewWidthAtom,
	ttmlReviewRomajiAtom,
	ttmlReviewShowPreviewAtom,
	ttmlReviewTrackAtom,
	ttmlReviewZoomAtom,
	ttmlSavedReviewsAtom,
	reviewSpectrogramLinesAtom,
	pendingReviewImportAtom,
} from "./states";
import {
	getCachedReviewAudio,
	saveCachedReviewAudio,
} from "./utils/audioCache";
import type {
	ReviewFlag,
	ReviewLine,
	ReviewTrackInfo,
	ReviewWord,
	SavedReview,
} from "./types";
import {
	buildDiscordReviewMarkdown,
	formatTimestampClock,
	getWordsText,
} from "./utils/exportMarkdown";
import { getFlagLabel } from "./utils/templateDefaults";

const PLACEHOLDER_TITLES = new Set(["untitled track", ""]);
const PLACEHOLDER_ARTISTS = new Set(["unknown artist", ""]);
const GENERIC_FILENAMES = new Set([
	"lyric",
	"untitled",
	"unnamed",
	"imported ttml",
	"pasted ttml",
	"remote-ttml",
	"discord-attachment",
	"discord-review",
	"current-editor-project",
	"current-project",
]);

function parseArtistTitleFromFileName(fileName?: string): {
	title: string;
	artist: string;
} {
	if (!fileName) return { title: "", artist: "" };
	const base = fileName
		.replace(/\.(ttml|xml|lrc|txt|mp3|flac|wav|m4a|ogg|opus|aac)$/i, "")
		.trim();
	if (!base || GENERIC_FILENAMES.has(base.toLowerCase())) {
		return { title: "", artist: "" };
	}
	const normalized = base.includes(" ") ? base : base.replace(/_/g, " ").trim();
	if (normalized.includes(" - ")) {
		const parts = normalized.split(" - ");
		return {
			artist: parts[0]?.trim() || "",
			title: parts.slice(1).join(" - ")?.trim() || "",
		};
	}
	return { title: normalized, artist: "" };
}

interface LineWordsListProps {
	line: ReviewLine;
	lineIdx: number;
	lineFlags: ReviewFlag[];
	isPlaying: boolean;
	isAudioPlaying: boolean;
	selectedSection: {
		lineIndex: number;
		startIndex: number;
		endIndex: number;
	} | null;
	handleWordMouseDown: (
		e: React.MouseEvent,
		lineIdx: number,
		wIdx: number,
	) => void;
	handleWordMouseEnter: (lineIdx: number, wIdx: number) => void;
	openFlagSheet: (
		lineIdx: number,
		startWIdx?: number,
		endWIdx?: number,
		existing?: ReviewFlag,
	) => void;
	t: (key: string, defaultValue?: string) => string;
}

const LineWordsList: FC<LineWordsListProps> = ({
	line,
	lineIdx,
	lineFlags,
	isPlaying,
	isAudioPlaying,
	selectedSection,
	handleWordMouseDown,
	handleWordMouseEnter,
	openFlagSheet,
	t,
}) => {
	const store = useStore();
	const [activeWordIdx, setActiveWordIdx] = useState<number>(-1);
	const activeWordIdxRef = useRef<number>(-1);

	// Synchronous active word fallback so word 0 is active on frame 0 with no 1-frame delay or flash
	const curTime = isPlaying && isAudioPlaying ? store.get(currentTimeAtom) : -1;
	const currentActiveWord = activeWordIdx >= 0
		? activeWordIdx
		: (isPlaying && isAudioPlaying && curTime > 0
			? (line.words || []).findIndex(
					(w) =>
						(w.startTime > 0 || w.endTime > 0) &&
						w.endTime >= w.startTime &&
						curTime >= w.startTime &&
						curTime < w.endTime,
				)
			: -1);

	useEffect(() => {
		if (!isPlaying || !isAudioPlaying) {
			if (activeWordIdxRef.current !== -1) {
				activeWordIdxRef.current = -1;
				setActiveWordIdx(-1);
			}
			return;
		}

		const words = line.words || [];
		if (words.length === 0) return;

		const updateActiveWord = () => {
			const curTime = store.get(currentTimeAtom);
			const curActive = activeWordIdxRef.current;

			// Quick check: if current active word is still running, avoid re-rendering
			if (curActive >= 0 && curActive < words.length) {
				const w = words[curActive];
				if (curTime >= w.startTime && curTime < w.endTime) {
					return;
				}
			}

			// Find newly active word
			const newActive = words.findIndex(
				(w) =>
					(w.startTime > 0 || w.endTime > 0) &&
					w.endTime >= w.startTime &&
					curTime >= w.startTime &&
					curTime < w.endTime,
			);

			if (newActive !== activeWordIdxRef.current) {
				activeWordIdxRef.current = newActive;
				setActiveWordIdx(newActive);
			}
		};

		updateActiveWord();
		return store.sub(currentTimeAtom, updateActiveWord);
	}, [isPlaying, isAudioPlaying, line.words, store]);

	if (!line.words || line.words.length === 0) {
		return (
			<span
				onClick={() => openFlagSheet(lineIdx, 0, 0)}
				style={{
					fontFamily: "var(--editor-font-family, inherit)",
					cursor: "pointer",
					padding: "4px 8px",
					borderRadius: "var(--radius-2)",
					color: isPlaying ? "var(--accent-11)" : "var(--gray-9)",
					backgroundColor: "var(--color-panel, var(--gray-a2))",
					border: "1px dashed var(--gray-a6)",
					fontSize: 13,
					fontWeight: isPlaying ? 600 : 500,
					display: "inline-block",
				}}
				title={t(
					"ttmlReview.emptyLineClickToFlag",
					"Empty line - click to flag",
				)}
			>
				{line.text || t("ttmlReview.emptyLine", "— Empty Line —")}
			</span>
		);
	}

	return (
		<>
			{line.words.map((w, wIdx) => {
				const isSpace =
					w.word.length > 0 && w.word.trim().length === 0;
				if (isSpace) {
					return (
						<span
							key={w.id || `${lineIdx}-${wIdx}`}
							data-space-word="true"
							style={{
								display: "inline-block",
								width: `${Math.max(1, w.word.length) * 6}px`,
								minWidth: "4px",
								height: "1.2em",
								pointerEvents: "none",
								userSelect: "none",
							}}
						/>
					);
				}

				const wordFlag = lineFlags.find(
					(f) => wIdx >= f.startWordIndex && wIdx <= f.endWordIndex,
				);
				const isWordPlaying = isPlaying && isAudioPlaying && currentActiveWord === wIdx;
				const isSelectedWord =
					selectedSection?.lineIndex === lineIdx &&
					wIdx >= selectedSection.startIndex &&
					wIdx <= selectedSection.endIndex;

				const wordSpan = (
					<span
						data-line-idx={lineIdx}
						data-word-idx={wIdx}
						onMouseDown={(e) => handleWordMouseDown(e, lineIdx, wIdx)}
						onMouseEnter={() => handleWordMouseEnter(lineIdx, wIdx)}
						onDoubleClick={() => {
							const s =
								selectedSection && selectedSection.lineIndex === lineIdx
									? selectedSection.startIndex
									: wIdx;
							const end =
								selectedSection && selectedSection.lineIndex === lineIdx
									? selectedSection.endIndex
									: wIdx;
							openFlagSheet(lineIdx, s, end, wordFlag);
						}}
						onClick={() => {
							if (wordFlag) {
								openFlagSheet(
									lineIdx,
									wordFlag.startWordIndex,
									wordFlag.endWordIndex,
									wordFlag,
								);
							}
						}}
						title={
							wordFlag
								? `${getFlagLabel(wordFlag)}: ${
										wordFlag.notes || wordFlag.autoNote || "Flagged"
									}`
								: t(
										"ttmlReview.clickToFlag",
										"Click word or drag across to select (Shift+click for range, double-click to flag)",
									)
						}
						style={{
							fontFamily: "var(--editor-font-family, inherit)",
							display: "inline-flex",
							alignItems: "center",
							cursor: "pointer",
							padding: "3px 8px",
							borderRadius: "var(--chip-radius, var(--radius-2))",
							backgroundColor: isSelectedWord
								? "var(--accent-a5)"
								: isWordPlaying
									? wordFlag
										? "var(--red-9)"
										: "var(--accent-9)"
									: wordFlag
										? "var(--red-3)"
										: "var(--color-panel, var(--gray-a3))",
							border: isSelectedWord
								? "1px solid var(--accent-a10)"
								: isWordPlaying
									? wordFlag
										? "1px solid var(--red-11)"
										: "1px solid var(--accent-11)"
									: wordFlag
										? "1px solid var(--red-8)"
										: "1px solid var(--gray-a5)",
							color: isWordPlaying
								? "#ffffff"
								: isSelectedWord
									? "var(--accent-12)"
									: wordFlag
										? "var(--red-11)"
										: "inherit",
							boxShadow: isWordPlaying
								? wordFlag
									? "0 0 10px var(--red-8)"
									: "0 0 10px var(--accent-a8)"
								: isSelectedWord
									? "0 0 0 2px var(--accent-a8)"
									: "var(--base-card-surface-box-shadow, 0 1px 2px rgba(0,0,0,0.06))",
							fontWeight: isWordPlaying || isSelectedWord ? 600 : 500,
							userSelect: "none",
							whiteSpace: "pre-wrap",
							transition: isWordPlaying
								? "none"
								: "background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease",
						}}
					>
						{w.word}
					</span>
				);

				if (wordFlag) {
					return (
						<Tooltip
							key={w.id || `${lineIdx}-${wIdx}`}
							content={`${getFlagLabel(wordFlag)}: ${
								wordFlag.notes || wordFlag.autoNote || "Flagged"
							}`}
						>
							{wordSpan}
						</Tooltip>
					);
				}

				return <span key={w.id || `${lineIdx}-${wIdx}`}>{wordSpan}</span>;
			})}
		</>
	);
};

export const TTMLReviewView = () => {
	const { t } = useTranslation();
	const setToolMode = useSetAtom(toolModeAtom);

	// Editor state
	const [editorLyrics, setEditorLyrics] = useAtom(lyricLinesAtom);
	const [editorSaveFileName, setEditorSaveFileName] = useAtom(saveFileNameAtom);
	const setSelectedLines = useSetAtom(selectedLinesAtom);

	const store = useStore();

	// Audio state
	const isAudioPlaying = useAtomValue(audioPlayingAtom);
	const setJooxAudioSearch = useSetAtom(jooxAudioSearchDialogAtom);
	const audioDownloadSource = useAtomValue(lyricImportAudioSourceAtom);
	const ytdlpFormat = useAtomValue(lyricImportYtDlpFormatAtom);
	const audioQuality = useAtomValue(jooxAudioQualityAtom);
	const [cacheReviewAudio, setCacheReviewAudio] = useAtom(
		ttmlReviewCacheAudioAtom,
	);

	const autoDownloadAudioForTrack = useCallback(
		async (songTitle: string, songArtist: string) => {
			if (!songTitle.trim()) return;
			if (cacheReviewAudio) {
				const cached = await getCachedReviewAudio(songTitle, songArtist);
				if (cached) {
					await audioEngine.loadMusic(cached, false, true);
					toast.success(
						t("ttmlReview.loadedCachedAudio", 'Loaded cached audio for "{title}"', {
							title: songTitle,
						}),
						{ autoClose: 2500 },
					);
					return;
				}
			}
			const toastId = toast.loading(
				t("ttmlReview.autoDownloadingAudio", 'Downloading audio for "{title}"…', {
					title: songTitle,
				}),
			);
			try {
				let audioFile: File | null = null;
				if (audioDownloadSource === "ytdlp") {
					const res = await downloadTrackWithYtDlp({
						trackTitle: songTitle,
						trackArtist: songArtist,
						format: (ytdlpFormat as any) || "mp3",
					});
					audioFile = res?.audioFile ?? null;
				}
				if (!audioFile) {
					const res = await JooxApi.searchAndGetAudio(
						songTitle,
						songArtist,
						undefined,
						audioQuality,
						audioDownloadSource,
					);
					if (res?.audioBlob) {
						audioFile = new File(
							[res.audioBlob],
							res.fileName || `${songTitle}.mp3`,
							{ type: res.audioBlob.type || "audio/mpeg" },
						);
						(audioFile as any).isAutoDownloaded = true;
					}
				}
				if (audioFile) {
					if (cacheReviewAudio) {
						void saveCachedReviewAudio(songTitle, songArtist, audioFile);
					}
					await audioEngine.loadMusic(audioFile, false, true);
					toast.update(toastId, {
						render: t("joox.audioLoaded", 'Loaded audio for "{title}"', {
							title: songTitle,
						}),
						type: "success",
						isLoading: false,
						autoClose: 3000,
					});
				} else {
					toast.dismiss(toastId);
				}
			} catch (err) {
				console.warn("Review auto-download audio failed:", err);
				toast.dismiss(toastId);
			}
		},
		[audioDownloadSource, ytdlpFormat, audioQuality, cacheReviewAudio, t],
	);

	// Review settings
	const [zoom, setZoom] = useAtom(ttmlReviewZoomAtom);
	const [showPreview, setShowPreview] = useAtom(ttmlReviewShowPreviewAtom);
	const [includeLineNumbers, setIncludeLineNumbers] = useAtom(
		ttmlReviewIncludeLineNumbersAtom,
	);
	const [showRomaji, setShowRomaji] = useAtom(ttmlReviewRomajiAtom);
	const activeLineRef = useRef<HTMLDivElement | null>(null);

	// Review data
	const [trackInfo, setTrackInfo] = useAtom(ttmlReviewTrackAtom);
	const [flags, setFlags] = useAtom(ttmlReviewFlagsAtom);
	const [reviewLines, setReviewLines] = useState<ReviewLine[]>([]);
	const [savedReviews, setSavedReviews] = useAtom(ttmlSavedReviewsAtom);
	const [savedReviewsOpen, setSavedReviewsOpen] = useState(false);
	const [showAiSidebar, setShowAiSidebar] = useState(false);

	// Flag modal state
	const [flagSheetOpen, setFlagSheetOpen] = useState(false);
	const [editingFlag, setEditingFlag] = useState<ReviewFlag | null>(null);
	const [activeLineIndex, setActiveLineIndex] = useState(0);
	const [activeStartWordIndex, setActiveStartWordIndex] = useState(0);
	const [activeEndWordIndex, setActiveEndWordIndex] = useState(0);
	const [activeQuotedText, setActiveQuotedText] = useState("");
	const [activeTargetType, setActiveTargetType] = useState<"line" | "writer">("line");
	const [activeWriterName, setActiveWriterName] = useState("");

	// Multi-word section selection & drag state
	const [selectedSection, setSelectedSection] = useState<{
		lineIndex: number;
		startIndex: number;
		endIndex: number;
	} | null>(null);
	const isDraggingRef = useRef(false);
	const dragAnchorRef = useRef<{ lineIndex: number; wordIndex: number } | null>(
		null,
	);
	const lastClickedWordRef = useRef<{
		lineIndex: number;
		wordIndex: number;
	} | null>(null);

	// URL / Paste popover
	const [showUrlInput, setShowUrlInput] = useState(false);
	const [urlOrXmlInput, setUrlOrXmlInput] = useState("");

	// File input ref
	const fileInputRef = useRef<HTMLInputElement>(null);

	// Storage key for saving flags
	const storageKey = useMemo(() => {
		const name = trackInfo?.fileName || trackInfo?.title || "current-project";
		return `tf:flags:${name}`;
	}, [trackInfo]);

	// Load flags from localStorage whenever track changes
	useEffect(() => {
		if (!storageKey) {
			setFlags([]);
			return;
		}
		try {
			const saved = localStorage.getItem(storageKey);
			if (saved) {
				const parsedFlags = JSON.parse(saved);
				if (Array.isArray(parsedFlags)) {
					setFlags(parsedFlags);
					return;
				}
			}
		} catch {
			// Ignore
		}
		setFlags([]);
	}, [storageKey, setFlags]);

	// Save flags to localStorage
	const updateFlags = useCallback(
		(newFlags: ReviewFlag[] | ((prev: ReviewFlag[]) => ReviewFlag[])) => {
			setFlags((prev) => {
				const resolved =
					typeof newFlags === "function" ? newFlags(prev) : newFlags;
				try {
					localStorage.setItem(storageKey, JSON.stringify(resolved));
				} catch {
					// Ignore
				}
				return resolved;
			});
		},
		[storageKey, setFlags],
	);

	// Convert parsed/editor lines into ReviewLine[]
	const loadLinesFromSource = useCallback(
		(
			rawLines: any[],
			metaItems: { key: string; value: string[] }[] = [],
			info: Partial<ReviewTrackInfo> = {},
		) => {
			let songTitle = info.title?.trim() || "";
			let songArtist = info.artist?.trim() || "";
			let songAlbum = info.album?.trim() || "";
			const songWriters: string[] = [...(info.songwriters || [])];

			for (const m of metaItems) {
				const k = m.key.toLowerCase();
				const firstVal = m.value[0]?.trim() || "";
				if (k === "title" || k === "musicname" || k === "trackname") {
					songTitle = firstVal || songTitle;
				}
				if (k === "artist" || k === "artists" || k === "author") {
					songArtist = firstVal || songArtist;
				}
				if (k === "album") songAlbum = firstVal || songAlbum;
				if (k === "songwriter") {
					for (const w of m.value) {
						if (w.trim() && !songWriters.includes(w.trim()))
							songWriters.push(w.trim());
					}
				}
			}

			if (!songTitle || !songArtist) {
				const fromFile = parseArtistTitleFromFileName(info.fileName);
				if (!songTitle && fromFile.title) songTitle = fromFile.title;
				if (!songArtist && fromFile.artist) songArtist = fromFile.artist;
			}

			const lines: ReviewLine[] = rawLines.map((line, idx) => {
				const words: ReviewWord[] = (line.words || []).map(
					(w: any, wIdx: number) => ({
						id: w.id || `w-${idx}-${wIdx}`,
						word: w.word || "",
						startTime: w.startTime || 0,
						endTime: w.endTime || 0,
						romanWord: w.romanWord || "",
					}),
				);
				const text = getWordsText(words);
				const isBg = !!(line.isBg ?? line.isBG);
				const voice = line.voice || line.agent;
				const roman = line.roman || line.romanLyric || "";
				return {
					id: line.id || `l-${idx}`,
					lineNumber: idx + 1,
					startTime: line.startTime || (words[0]?.startTime ?? 0),
					endTime:
						line.endTime || (words[words.length - 1]?.endTime ?? 0),
					isBg,
					isBG: isBg,
					isDuet: !!line.isDuet,
					voice,
					agent: voice,
					isLineSynced: !!line.isLineSynced,
					words,
					text,
					roman,
					romanLyric: roman,
				};
			});

			const resolvedFileName =
				info.fileName ||
				(songArtist || songTitle
					? `${songArtist || "Unknown Artist"} - ${songTitle || "Untitled Track"}`
					: undefined);
			setSelectedSection(null);
			setFlagSheetOpen(false);
			setActivePlayingLineIndex(-1);
			activePlayingLineIndexRef.current = -1;
			setReviewLines(lines);
			setTrackInfo({
				title: songTitle || "Untitled Track",
				artist: songArtist || "Unknown Artist",
				album: songAlbum,
				songwriters: songWriters,
				sourceType: info.sourceType || "current-project",
				fileName: resolvedFileName,
				rawXml: info.rawXml,
				metadata: metaItems,
			});
			if (
				(info.sourceType === "file" || info.sourceType === "url") &&
				resolvedFileName
			) {
				setEditorSaveFileName(resolvedFileName);
				if (songTitle) {
					void autoDownloadAudioForTrack(songTitle, songArtist);
				}
			}
		},
		[setTrackInfo, setEditorSaveFileName, autoDownloadAudioForTrack],
	);

	// Load Current Editor Project
	const loadCurrentProject = useCallback(() => {
		if (editorLyrics && editorLyrics.lyricLines.length > 0) {
			loadLinesFromSource(
				editorLyrics.lyricLines,
				editorLyrics.metadata || [],
				{
					sourceType: "current-project",
					fileName: editorSaveFileName || "current-editor-project",
				},
			);
			toast.info(
				t("ttmlReview.loadedCurrentProject", "Loaded current editor project"),
				{ autoClose: 2000 },
			);
		} else {
			toast.warning(
				t(
					"ttmlReview.emptyProject",
					"Current editor project is empty. Open a TTML file to review.",
				),
			);
		}
	}, [editorLyrics, editorSaveFileName, loadLinesFromSource, t]);

	// Consume external review imports (e.g. from Equicord Discord plugin)
	const [pendingImport, setPendingImport] = useAtom(pendingReviewImportAtom);
	const isImportingExternalRef = useRef(false);

	// Auto-load current project on initial mount if empty and no external import is pending
	useEffect(() => {
		if (pendingImport || isImportingExternalRef.current) return;
		if (reviewLines.length === 0) {
			if (editorLyrics && editorLyrics.lyricLines.length > 0) {
				loadCurrentProject();
			}
		}
	}, [pendingImport, reviewLines.length, editorLyrics, loadCurrentProject]);

	// Listen for Escape key to exit review mode
	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape" && !flagSheetOpen) {
				setToolMode(ToolMode.Edit);
			}
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [flagSheetOpen, setToolMode]);

	// Parse XML file or text
	const loadFromXmlString = useCallback(
		(xmlText: string, fileName = "Imported TTML") => {
			try {
				const parsed = parseTTML(xmlText);
				if (!parsed.lyricLines || parsed.lyricLines.length === 0) {
					toast.error(
						t(
							"ttmlReview.noLinesFound",
							"Could not find any lyric lines in this TTML.",
						),
					);
					return;
				}

				// Also parse any general songwriter tags if not already in metadata
				const parser = new DOMParser();
				const doc = parser.parseFromString(xmlText, "application/xml");
				const rawWriters = Array.from(doc.getElementsByTagName("songwriter"))
					.map((el) => el.textContent?.trim() || "")
					.filter(Boolean);

				const meta = [...(parsed.metadata || [])];
				if (rawWriters.length > 0) {
					const existing = meta.find((m) => m.key.toLowerCase() === "songwriter");
					if (existing) {
						for (const w of rawWriters) {
							if (!existing.value.includes(w)) existing.value.push(w);
						}
					} else {
						meta.push({ key: "songwriter", value: rawWriters });
					}
				}

				loadLinesFromSource(parsed.lyricLines, meta, {
					sourceType: "file",
					fileName,
					rawXml: xmlText,
				});
				toast.success(
					t(
						"ttmlReview.loadedFile",
						`Loaded ${parsed.lyricLines.length} lines for review!`,
					),
				);
			} catch (err) {
				console.error("Failed to parse TTML:", err);
				toast.error(
					t(
						"ttmlReview.parseError",
						"Failed to parse TTML file. Please ensure it is valid XML.",
					),
				);
			}
		},
		[loadLinesFromSource, t],
	);

	useEffect(() => {
		if (!pendingImport) return;
		const payload = pendingImport;
		isImportingExternalRef.current = true;
		setPendingImport(null);

		void (async () => {
			try {
				let xmlText = payload.content;
				if (!xmlText && payload.url) {
					const res = await fetch(payload.url);
					if (!res.ok) throw new Error(`HTTP ${res.status}`);
					xmlText = await res.text();
				}
				if (xmlText) {
					loadFromXmlString(
						xmlText,
						payload.filename || "discord-review.ttml",
					);
				}
			} catch (err) {
				console.error("Failed to import TTML from Equicord:", err);
				toast.error(
					t(
						"ttmlReview.equicordImportError",
						"Failed to load TTML from Discord.",
					),
				);
			} finally {
				isImportingExternalRef.current = false;
			}
		})();
	}, [pendingImport, setPendingImport, loadFromXmlString, t]);

	// Handle File Upload
	const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = (event) => {
			const content = event.target?.result as string;
			if (content) {
				loadFromXmlString(content, file.name);
			}
		};
		reader.readAsText(file);
		e.target.value = "";
	};

	// Handle Drag and Drop
	const handleDrop = (e: React.DragEvent) => {
		e.preventDefault();
		const file = e.dataTransfer.files?.[0];
		if (file) {
			const reader = new FileReader();
			reader.onload = (event) => {
				const content = event.target?.result as string;
				if (content) {
					loadFromXmlString(content, file.name);
				}
			};
			reader.readAsText(file);
		}
	};

	// Handle URL Fetch or Raw XML Paste
	const handleUrlOrXmlSubmit = async () => {
		const input = urlOrXmlInput.trim();
		if (!input) return;

		if (input.startsWith("<") && input.includes("tt")) {
			loadFromXmlString(input, "Pasted TTML");
			setShowUrlInput(false);
			setUrlOrXmlInput("");
			return;
		}

		try {
			toast.info(t("ttmlReview.fetchingUrl", "Fetching TTML from URL..."));
			const res = await fetch(input);
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			const text = await res.text();
			const urlFileName =
				decodeURIComponent(input.split("?")[0].split("/").pop() || "") ||
				"remote-ttml";
			loadFromXmlString(text, urlFileName);
			setShowUrlInput(false);
			setUrlOrXmlInput("");
		} catch (err) {
			console.error("Failed to fetch TTML URL:", err);
			toast.error(
				t("ttmlReview.fetchFailed", "Could not fetch TTML link. Check the URL."),
			);
		}
	};

	// Raise Flag on Word / Span
	const openFlagSheet = (
		lineIdx: number,
		startWIdx: number,
		endWIdx: number,
		existing?: ReviewFlag,
	) => {
		const line = reviewLines[lineIdx];
		if (!line) return;

		let quote = "";
		if (line.words && line.words.length > 0) {
			const s = Math.max(0, Math.min(startWIdx, line.words.length - 1));
			const e = Math.max(s, Math.min(endWIdx, line.words.length - 1));
			quote = getWordsText(line.words.slice(s, e + 1));
		} else {
			quote = line.text;
		}

		setActiveTargetType("line");
		setActiveWriterName("");
		setActiveLineIndex(lineIdx);
		setActiveStartWordIndex(startWIdx);
		setActiveEndWordIndex(endWIdx);
		setActiveQuotedText(quote);
		setEditingFlag(existing || null);
		setFlagSheetOpen(true);
	};

	// Raise or Edit Flag on a Songwriter
	const openWriterFlagSheet = (writerName: string, existing?: ReviewFlag) => {
		setActiveTargetType("writer");
		setActiveWriterName(writerName);
		setActiveQuotedText(writerName || "Songwriter");
		setActiveLineIndex(-1);
		setActiveStartWordIndex(-1);
		setActiveEndWordIndex(-1);
		setEditingFlag(existing || null);
		setFlagSheetOpen(true);
	};

	// Word mouse interactions for single-word click, Shift+click range, and drag selection
	const handleWordMouseDown = (
		e: React.MouseEvent,
		lineIdx: number,
		wIdx: number,
	) => {
		if (e.button !== 0) return;
		// Prevent native text dragging / selection so mousemove/mouseenter tracks across words
		e.preventDefault();

		if (e.shiftKey && lastClickedWordRef.current?.lineIndex === lineIdx) {
			const start = Math.min(lastClickedWordRef.current.wordIndex, wIdx);
			const end = Math.max(lastClickedWordRef.current.wordIndex, wIdx);
			lastClickedWordRef.current = { lineIndex: lineIdx, wordIndex: wIdx };
			setSelectedSection({
				lineIndex: lineIdx,
				startIndex: start,
				endIndex: end,
			});
			return;
		}

		isDraggingRef.current = true;
		dragAnchorRef.current = { lineIndex: lineIdx, wordIndex: wIdx };
		lastClickedWordRef.current = { lineIndex: lineIdx, wordIndex: wIdx };
		setSelectedSection({
			lineIndex: lineIdx,
			startIndex: wIdx,
			endIndex: wIdx,
		});
	};

	const handleWordMouseEnter = (lineIdx: number, wIdx: number) => {
		if (
			isDraggingRef.current &&
			dragAnchorRef.current &&
			dragAnchorRef.current.lineIndex === lineIdx
		) {
			const start = Math.min(dragAnchorRef.current.wordIndex, wIdx);
			const end = Math.max(dragAnchorRef.current.wordIndex, wIdx);
			setSelectedSection({
				lineIndex: lineIdx,
				startIndex: start,
				endIndex: end,
			});
		}
	};

	const handleContainerMouseMove = (e: React.MouseEvent) => {
		if (!isDraggingRef.current || !dragAnchorRef.current) return;
		const el = document.elementFromPoint(e.clientX, e.clientY);
		const wordEl = el?.closest("[data-word-idx]") as HTMLElement | null;
		if (wordEl) {
			const targetLine = Number(wordEl.dataset.lineIdx);
			const targetWord = Number(wordEl.dataset.wordIdx);
			if (
				targetLine === dragAnchorRef.current.lineIndex &&
				!Number.isNaN(targetWord)
			) {
				const start = Math.min(dragAnchorRef.current.wordIndex, targetWord);
				const end = Math.max(dragAnchorRef.current.wordIndex, targetWord);
				setSelectedSection({
					lineIndex: targetLine,
					startIndex: start,
					endIndex: end,
				});
			}
		}
	};

	useEffect(() => {
		const handleGlobalMouseUp = () => {
			if (isDraggingRef.current) {
				isDraggingRef.current = false;
				if (
					dragAnchorRef.current &&
					selectedSection &&
					dragAnchorRef.current.lineIndex === selectedSection.lineIndex &&
					selectedSection.startIndex !== selectedSection.endIndex
				) {
					// User explicitly dragged across multiple words - auto open flag sheet for section
					const lineFlags = flags.filter(
						(f) => f.lineIndex === selectedSection.lineIndex,
					);
					const matchingFlag = lineFlags.find(
						(f) =>
							(selectedSection.startIndex >= f.startWordIndex &&
								selectedSection.endIndex <= f.endWordIndex) ||
							(f.startWordIndex >= selectedSection.startIndex &&
								f.endWordIndex <= selectedSection.endIndex),
					);
					openFlagSheet(
						selectedSection.lineIndex,
						selectedSection.startIndex,
						selectedSection.endIndex,
						matchingFlag,
					);
				}
				dragAnchorRef.current = null;
			}
		};

		window.addEventListener("mouseup", handleGlobalMouseUp);
		return () => window.removeEventListener("mouseup", handleGlobalMouseUp);
	}, [selectedSection, flags]);

	// Save or Delete Flag
	const handleSaveFlag = (flag: ReviewFlag) => {
		updateFlags((prev) => {
			const existingIndex = prev.findIndex((f) => f.id === flag.id);
			if (existingIndex >= 0) {
				const next = [...prev];
				next[existingIndex] = flag;
				return next;
			}
			return [...prev, flag];
		});
	};

	const handleDeleteFlag = (flagId: string) => {
		updateFlags((prev) => prev.filter((f) => f.id !== flagId));
		toast.info(t("ttmlReview.flagDeleted", "Flag removed"));
	};

	const buildFlagFromAiIssue = useCallback(
		(issue: AiCheckIssue, idOffset = 0): ReviewFlag | null => {
			const line = reviewLines[issue.lineIndex];
			if (!line) return null;
			const words = line.words || [];
			let startWordIndex = 0;
			let endWordIndex = Math.max(0, words.length - 1);
			const needle = issue.quotedText
				.replace(/\\/g, "")
				.trim()
				.replace(/\s+/g, " ")
				.toLowerCase();
			if (needle && words.length > 0) {
				const exactIdx = words.findIndex(
					(w) => w.word.trim().toLowerCase() === needle,
				);
				if (exactIdx >= 0) {
					startWordIndex = exactIdx;
					endWordIndex = exactIdx;
				} else {
					// Match across multiple word/syllable tokens using character offsets
					const hasSpaces = words.some(
						(w) =>
							(w.word.length > 0 && w.word.trim().length === 0) ||
							/\s$/.test(w.word),
					);
					const ranges: Array<{ idx: number; start: number; end: number }> = [];
					let fullText = "";
					for (let i = 0; i < words.length; i++) {
						if (i > 0 && !hasSpaces) {
							fullText += " ";
						}
						const part = words[i].word || "";
						const start = fullText.length;
						fullText += part.toLowerCase();
						ranges.push({ idx: i, start, end: fullText.length });
					}
					const matchPos = fullText.indexOf(needle);
					if (matchPos >= 0) {
						const matchEnd = matchPos + needle.length;
						const overlapping = ranges.filter(
							(r) =>
								r.end > matchPos &&
								r.start < matchEnd &&
								words[r.idx].word.trim().length > 0,
						);
						if (overlapping.length > 0) {
							startWordIndex = overlapping[0].idx;
							endWordIndex = overlapping[overlapping.length - 1].idx;
						}
					} else {
						const partialIdx = words.findIndex(
							(w) =>
								w.word.trim().length > 0 &&
								w.word.toLowerCase().includes(needle),
						);
						if (partialIdx >= 0) {
							startWordIndex = partialIdx;
							endWordIndex = partialIdx;
						}
					}
				}
			}
			const quoted =
				(issue.quotedText
					? issue.quotedText.replace(/\\/g, "").trim()
					: "") ||
				(words.length > 0
					? getWordsText(words.slice(startWordIndex, endWordIndex + 1))
					: line.text);
			const suggestion = issue.suggestion.trim();
			let noteText = issue.note.trim();
			if (issue.category === "Suggest syllable split" && suggestion) {
				const currentSplit = issue.quotedText.trim() || quoted;
				if (!noteText.includes(suggestion)) {
					noteText = `The word "${currentSplit}" should be split into "${suggestion}" instead.`;
				}
			} else if (suggestion && !noteText.includes(suggestion)) {
				noteText = noteText
					? `${noteText.replace(/\.$/, "")}. Suggested: "${suggestion}".`
					: `Change "${quoted}" to "${suggestion}".`;
			}
			return {
				id: Date.now() + idOffset,
				targetType: "line",
				lineIndex: issue.lineIndex,
				startWordIndex,
				endWordIndex,
				tpl: issue.category,
				notes: noteText,
				autoNote: noteText,
				quotedText: quoted,
			};
		},
		[reviewLines],
	);

	const handleFlagAiIssue = useCallback(
		(issue: AiCheckIssue) => {
			const flag = buildFlagFromAiIssue(issue);
			if (!flag) return;
			updateFlags((prev) => {
				const exists = prev.some(
					(f) =>
						f.lineIndex === flag.lineIndex &&
						f.tpl === flag.tpl &&
						f.quotedText.toLowerCase() === flag.quotedText.toLowerCase(),
				);
				return exists ? prev : [...prev, flag];
			});
		},
		[buildFlagFromAiIssue, updateFlags],
	);

	const handleAutoFlagAiIssues = useCallback(
		(issues: AiCheckIssue[]) => {
			let added = 0;
			updateFlags((prev) => {
				const next = [...prev];
				issues.forEach((issue, idx) => {
					const flag = buildFlagFromAiIssue(issue, idx);
					if (!flag) return;
					const exists = next.some(
						(f) =>
							f.lineIndex === flag.lineIndex &&
							f.tpl === flag.tpl &&
							f.quotedText.toLowerCase() === flag.quotedText.toLowerCase(),
					);
					if (!exists) {
						next.push(flag);
						added++;
					}
				});
				return next;
			});
			if (added > 0) {
				toast.success(
					t("ttmlReview.aiAutoFlagged", "Auto-flagged {count} issue(s)", {
						count: added,
					}),
				);
			} else {
				toast.info(
					t("aiSidebar.noNewFlags", "All found issues are already flagged."),
				);
			}
		},
		[buildFlagFromAiIssue, updateFlags, t],
	);

	// Copy formatted report for Discord or Spicy Ticket
	const handleCopyReview = async (format: "discord" | "spicy") => {
		if (flags.length === 0) {
			toast.info(t("ttmlReview.noFlagsToCopy", "No flags to export yet."));
			return;
		}

		const markdown = buildDiscordReviewMarkdown({
			flags,
			lines: reviewLines,
			includeLineNumbers,
			trackTitle: trackInfo?.title,
			trackArtist: trackInfo?.artist,
			format,
		});

		if (!markdown) {
			toast.warning(t("ttmlReview.noFlagsToCopy", "No flags to export yet."));
			return;
		}

		let copied = false;
		if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
			try {
				await navigator.clipboard.writeText(markdown);
				copied = true;
			} catch (e) {
				console.warn(
					"navigator.clipboard.writeText failed, attempting fallback:",
					e,
				);
			}
		}

		if (!copied) {
			try {
				const textArea = document.createElement("textarea");
				textArea.value = markdown;
				textArea.style.position = "fixed";
				textArea.style.left = "-9999px";
				textArea.style.top = "-9999px";
				document.body.appendChild(textArea);
				textArea.focus();
				textArea.select();
				copied = document.execCommand("copy");
				document.body.removeChild(textArea);
			} catch (e) {
				console.error("Fallback clipboard copy failed:", e);
			}
		}

		if (copied) {
			toast.success(
				format === "spicy"
					? t(
							"ttmlReview.copiedTicket",
							"Copied formatted review for Ticket to clipboard!",
						)
					: t(
							"ttmlReview.copiedDiscord",
							"Copied formatted review for Discord to clipboard!",
						),
			);
		} else {
			toast.error(t("ttmlReview.copyFailed", "Failed to copy to clipboard."));
		}
	};

	// Download report as .md (uses native Save dialog on Tauri desktop)
	const handleDownloadMarkdown = async () => {
		const markdown = buildDiscordReviewMarkdown({
			flags,
			lines: reviewLines,
			includeLineNumbers,
			trackTitle: trackInfo?.title,
			trackArtist: trackInfo?.artist,
			format: "spicy",
		});

		if (!markdown) {
			toast.info(t("ttmlReview.noFlagsToCopy", "No flags to export yet."));
			return;
		}

		const safeTitle = (trackInfo?.title || "review")
			.toLowerCase()
			.replace(/[^a-z0-9_-]/g, "-");
		const defaultFileName = `${safeTitle}-review.md`;

		const isTauriEnv =
			typeof window !== "undefined" &&
			(Boolean((window as any).__TAURI__) ||
				Boolean((window as any).__TAURI_INTERNALS__) ||
				Boolean(import.meta.env.TAURI_ENV_PLATFORM));

		if (isTauriEnv) {
			try {
				const { save } = await import("@tauri-apps/plugin-dialog");
				const filePath = await save({
					defaultPath: defaultFileName,
					filters: [{ name: "Markdown", extensions: ["md"] }],
				});
				if (!filePath) return;
				const { writeTextFile } = await import("@tauri-apps/plugin-fs");
				await writeTextFile(filePath, markdown);
				toast.success(
					t("ttmlReview.downloadedMd", "Saved review to {path}", {
						path: filePath,
					}),
				);
				return;
			} catch (err) {
				console.error("Native markdown save failed:", err);
				toast.error(
					t("ttmlReview.downloadMdFailed", "Failed to save markdown file."),
				);
				return;
			}
		}

		const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = defaultFileName;
		a.click();
		URL.revokeObjectURL(url);
	};

	const handleSaveReview = useCallback(() => {
		if (!trackInfo || reviewLines.length === 0) {
			toast.info(t("ttmlReview.nothingToSave", "No review loaded to save."));
			return;
		}
		const id = trackInfo.fileName || `${trackInfo.artist} - ${trackInfo.title}`;
		const entry: SavedReview = {
			id,
			title: trackInfo.title,
			artist: trackInfo.artist,
			album: trackInfo.album,
			songwriters: trackInfo.songwriters,
			fileName: trackInfo.fileName,
			rawXml: trackInfo.rawXml,
			metadata: trackInfo.metadata,
			lines: reviewLines,
			flags,
			savedAt: Date.now(),
		};
		try {
			localStorage.setItem(storageKey, JSON.stringify(flags));
		} catch {
			// Ignore storage quota errors for flag cache
		}
		setSavedReviews((prev) =>
			[entry, ...prev.filter((item) => item.id !== id)].slice(0, 50),
		);
		toast.success(
			t("ttmlReview.reviewSaved", 'Saved review for "{title}"', {
				title: trackInfo.title,
			}),
		);
	}, [trackInfo, reviewLines, flags, storageKey, setSavedReviews, t]);

	const handleLoadSavedReview = useCallback(
		(saved: SavedReview) => {
			const nextStorageKey = `tf:flags:${saved.fileName || saved.title || "current-project"}`;
			try {
				localStorage.setItem(nextStorageKey, JSON.stringify(saved.flags || []));
			} catch {
				// Ignore
			}
			setSelectedSection(null);
			setFlagSheetOpen(false);
			setActivePlayingLineIndex(-1);
			activePlayingLineIndexRef.current = -1;
			setReviewLines(saved.lines || []);
			setFlags(saved.flags || []);
			setTrackInfo({
				title: saved.title,
				artist: saved.artist,
				album: saved.album,
				songwriters: saved.songwriters,
				sourceType: "file",
				fileName: saved.fileName,
				rawXml: saved.rawXml,
				metadata: saved.metadata,
			});
			if (saved.fileName) {
				setEditorSaveFileName(saved.fileName);
			}
			if (cacheReviewAudio && saved.title) {
				const cleanTitle =
					saved.title.toLowerCase() === "untitled track" ? "" : saved.title;
				const cleanArtist =
					saved.artist.toLowerCase() === "unknown artist" ? "" : saved.artist;
				if (cleanTitle) {
					void getCachedReviewAudio(cleanTitle, cleanArtist).then((cached) => {
						if (cached) {
							void audioEngine.loadMusic(cached, false, true);
						}
					});
				}
			}
			setSavedReviewsOpen(false);
			toast.success(
				t("ttmlReview.reviewLoaded", 'Opened saved review for "{title}"', {
					title: saved.title,
				}),
			);
		},
		[setFlags, setTrackInfo, setEditorSaveFileName, cacheReviewAudio, t],
	);

	const handleDeleteSavedReview = useCallback(
		(reviewId: string) => {
			setSavedReviews((prev) => prev.filter((item) => item.id !== reviewId));
			toast.info(t("ttmlReview.reviewDeleted", "Saved review deleted"));
		},
		[setSavedReviews, t],
	);

	// Jump back to main editor and highlight line
	const jumpToEditorLine = (lineIdx: number) => {
		const line = reviewLines[lineIdx];
		if (!line) return;
		setSelectedLines(new Set([line.id]));
		setToolMode(ToolMode.Edit);
	};

	// Download Audio Beta action
	const handleDownloadAudio = useCallback(() => {
		let title = trackInfo?.title?.trim() || "";
		let artist = trackInfo?.artist?.trim() || "";
		if (PLACEHOLDER_TITLES.has(title.toLowerCase())) title = "";
		if (PLACEHOLDER_ARTISTS.has(artist.toLowerCase())) artist = "";
		if (!title && !artist) {
			const fromFile = parseArtistTitleFromFileName(trackInfo?.fileName);
			title = fromFile.title;
			artist = fromFile.artist;
		}
		setJooxAudioSearch({
			open: true,
			title,
			artist,
		});
	}, [trackInfo, setJooxAudioSearch]);

	const seekToLine = (line: ReviewLine) => {
		audioEngine.seekMusic(line.startTime / 1000);
		if (!isAudioPlaying) {
			void audioEngine.play();
		}
	};

	// Calculate writer flags and lines that have flags
	const writerFlags = useMemo(() => {
		return flags.filter((f) => f.targetType === "writer" || f.lineIndex < 0);
	}, [flags]);

	const flaggedLineIndices = useMemo(() => {
		return new Set(
			flags
				.filter((f) => f.targetType !== "writer" && f.lineIndex >= 0)
				.map((f) => f.lineIndex),
		);
	}, [flags]);

	// Track active playing line index via store subscription to avoid 60fps re-rendering of whole tree
	const [activePlayingLineIndex, setActivePlayingLineIndex] = useState(-1);
	const activePlayingLineIndexRef = useRef(-1);

	useEffect(() => {
		if (!isAudioPlaying) {
			if (activePlayingLineIndexRef.current !== -1) {
				activePlayingLineIndexRef.current = -1;
				setActivePlayingLineIndex(-1);
			}
			return;
		}

		const handleTimeUpdate = () => {
			const curTime = store.get(currentTimeAtom);
			if (curTime <= 0 || reviewLines.length === 0) {
				if (activePlayingLineIndexRef.current !== -1) {
					activePlayingLineIndexRef.current = -1;
					setActivePlayingLineIndex(-1);
				}
				return;
			}

			const curIdx = activePlayingLineIndexRef.current;
			if (curIdx >= 0 && curIdx < reviewLines.length) {
				const curLine = reviewLines[curIdx];
				// 1. If currently inside the active line
				if (curTime >= curLine.startTime && curTime <= curLine.endTime) {
					return;
				}
				// 2. If in a normal inter-line gap before the next line (within 2s),
				// keep current line active until the next line actually starts,
				// avoiding jarring 1-frame unhighlight flicker!
				if (curIdx < reviewLines.length - 1) {
					const nextLine = reviewLines[curIdx + 1];
					if (curTime > curLine.endTime && curTime < nextLine.startTime) {
						if (nextLine.startTime - curLine.endTime <= 2000) {
							return;
						}
					}
				}
			}

			// 3. Find exact line index
			let newIdx = reviewLines.findIndex(
				(l) => curTime >= l.startTime && curTime <= l.endTime,
			);

			// 4. If between lines within a 2s inter-line gap, keep the line that just ended
			if (newIdx === -1) {
				const recentIdx = reviewLines.findLastIndex(
					(l) => curTime >= l.startTime && curTime <= l.endTime + 2000,
				);
				if (recentIdx !== -1 && recentIdx < reviewLines.length - 1) {
					const nextLine = reviewLines[recentIdx + 1];
					if (
						curTime < nextLine.startTime &&
						nextLine.startTime - reviewLines[recentIdx].endTime <= 2000
					) {
						newIdx = recentIdx;
					}
				}
			}

			if (newIdx !== activePlayingLineIndexRef.current) {
				activePlayingLineIndexRef.current = newIdx;
				setActivePlayingLineIndex(newIdx);
			}
		};

		handleTimeUpdate();
		return store.sub(currentTimeAtom, handleTimeUpdate);
	}, [isAudioPlaying, reviewLines, store]);

	// Auto-scroll to active playing line only when outside viewport
	useEffect(() => {
		if (!isAudioPlaying || activePlayingLineIndex < 0 || !activeLineRef.current) {
			return;
		}
		const el = activeLineRef.current;
		const viewport = el.closest(".rt-ScrollAreaViewport") as HTMLElement | null;
		if (viewport) {
			const top = el.offsetTop - viewport.scrollTop;
			const bottom = top + el.offsetHeight;
			const viewHeight = viewport.clientHeight;
			// Only scroll if line is out of viewport view (avoid forced getBoundingClientRect reflow)
			if (top < 24 || bottom > viewHeight - 24) {
				el.scrollIntoView({
					block: "nearest",
					inline: "nearest",
					behavior: "auto",
				});
			}
		} else {
			el.scrollIntoView({
				block: "nearest",
				inline: "nearest",
				behavior: "auto",
			});
		}
	}, [activePlayingLineIndex, isAudioPlaying]);

	// Check if any line is duet
	const hasAnyDuetLines = useMemo(() => {
		return reviewLines.some((l) => l.isDuet);
	}, [reviewLines]);

	// Check if any line has romanization
	const hasAnyRomaji = useMemo(() => {
		return reviewLines.some((l) => !!l.roman);
	}, [reviewLines]);

	// Active lyrics for live preview switcher
	const activePreviewLyrics = useMemo<TTMLLyric>(() => {
		if (
			trackInfo?.sourceType === "current-project" &&
			editorLyrics?.lyricLines?.length > 0
		) {
			return editorLyrics;
		}
		return {
			lyricLines: reviewLines.map((l, idx) => ({
				id: l.id || `line-${idx}`,
				startTime: l.startTime,
				endTime: l.endTime,
				isDuet: !!l.isDuet,
				isBG: !!(l.isBg ?? l.isBG),
				agent: l.voice || l.agent,
				ignoreSync: false,
				isLineSynced: l.isLineSynced,
				words: (l.words || []).map((w, wIdx) => ({
					id: w.id || `w-${idx}-${wIdx}`,
					word: w.word,
					startTime: w.startTime,
					endTime: w.endTime,
					romanWord: w.romanWord || "",
					obscene: false,
				})),
				romanLyric: l.roman || l.romanLyric || "",
				translatedLyric: "",
			})),
			metadata: [
				...(trackInfo?.title ? [{ key: "title", value: [trackInfo.title] }] : []),
				...(trackInfo?.artist
					? [{ key: "artist", value: [trackInfo.artist] }]
					: []),
				...(trackInfo?.album ? [{ key: "album", value: [trackInfo.album] }] : []),
				...(trackInfo?.sourceType === "current-project" && editorLyrics?.metadata
					? editorLyrics.metadata
					: []),
			],
			marks:
				trackInfo?.sourceType === "current-project" && editorLyrics?.marks
					? editorLyrics.marks
					: [],
			sections:
				trackInfo?.sourceType === "current-project" && editorLyrics?.sections
					? editorLyrics.sections
					: [],
		};
	}, [trackInfo, editorLyrics, reviewLines]);

	const handleImportToEditor = useCallback(() => {
		if (reviewLines.length === 0) return;
		try {
			let nextLyrics: TTMLLyric = activePreviewLyrics;
			if (trackInfo?.rawXml) {
				const parsed = parseTTML(trackInfo.rawXml);
				if (parsed.lyricLines && parsed.lyricLines.length > 0) {
					nextLyrics = parsed;
				}
			}
			setEditorLyrics(nextLyrics);
			if (trackInfo?.fileName) {
				setEditorSaveFileName(trackInfo.fileName);
			}
			setSelectedLines(new Set());
			setToolMode(ToolMode.Edit);
			toast.success(
				t(
					"ttmlReview.importedToEditor",
					'Imported "{title}" into Editor',
					{
						title: trackInfo?.title || "TTML",
					},
				),
			);
		} catch (err) {
			console.error("Failed to import review TTML to editor:", err);
			toast.error(
				t(
					"ttmlReview.importToEditorFailed",
					"Failed to import TTML into editor.",
				),
			);
		}
	}, [
		reviewLines.length,
		activePreviewLyrics,
		trackInfo,
		setEditorLyrics,
		setEditorSaveFileName,
		setSelectedLines,
		setToolMode,
		t,
	]);

	const [reviewSpectrogramLines, setReviewSpectrogramLines] = useAtom(
		reviewSpectrogramLinesAtom,
	);
	useEffect(() => {
		setReviewSpectrogramLines(activePreviewLyrics.lyricLines);
		return () => setReviewSpectrogramLines(null);
	}, [activePreviewLyrics.lyricLines, setReviewSpectrogramLines]);

	// Sync spectrogram edits back into reviewLines when timestamps change
	useEffect(() => {
		if (!reviewSpectrogramLines || reviewSpectrogramLines.length !== reviewLines.length) {
			return;
		}
		let changed = false;
		const nextLines = reviewLines.map((rl, idx) => {
			const sl = reviewSpectrogramLines[idx];
			if (!sl || sl.id !== rl.id) return rl;
			const wordsChanged =
				sl.words.length === rl.words.length &&
				sl.words.some(
					(sw, wi) =>
						sw.startTime !== rl.words[wi].startTime ||
						sw.endTime !== rl.words[wi].endTime,
				);
			if (
				sl.startTime === rl.startTime &&
				sl.endTime === rl.endTime &&
				!wordsChanged
			) {
				return rl;
			}
			changed = true;
			return {
				...rl,
				startTime: sl.startTime,
				endTime: sl.endTime,
				words: rl.words.map((rw, wi) => ({
					...rw,
					startTime: sl.words[wi]?.startTime ?? rw.startTime,
					endTime: sl.words[wi]?.endTime ?? rw.endTime,
				})),
			};
		});
		if (changed) {
			setReviewLines(nextLines);
		}
	}, [reviewSpectrogramLines, reviewLines]);

	return (
		<Box
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				overflow: "hidden",
				backgroundColor: "var(--color-background, var(--editor-bg, #0b0b0d))",
			}}
		>
			{/* Top Bar */}
			<Flex
				justify="between"
				align="center"
				px="4"
				py="2"
				style={{
					borderBottom: "1px solid var(--gray-a4)",
					backgroundColor: "var(--gray-a2)",
					flexShrink: 0,
				}}
			>
				<Flex align="center" gap="3">
					<Flex direction="column" gap="0">
						<Heading size="3" style={{ lineHeight: 1.2 }}>
							{t("ttmlReview.title", "TTML Reviewer")}
						</Heading>
						<Text size="1" color="gray">
							{trackInfo?.title
								? `${trackInfo.title} • ${trackInfo.artist}${trackInfo.fileName ? ` (${trackInfo.fileName})` : ""}`
								: t("ttmlReview.subtitle", "Review TTML & export for Discord")}
						</Text>
					</Flex>
				</Flex>

				{/* Action Controls */}
				<Flex align="center" gap="2">
					<Button
						size="1"
						variant={trackInfo?.sourceType === "file" ? "solid" : "soft"}
						color="gray"
						onClick={() => fileInputRef.current?.click()}
						title={t("ttmlReview.openFile", "Open an external TTML file")}
					>
						<FolderOpen16Regular />
						{t("ttmlReview.openFileShort", "Open TTML")}
					</Button>

					{/* Download Audio (Beta) */}
					<Button
						size="1"
						variant="soft"
						color="orange"
						onClick={handleDownloadAudio}
						title={t(
							"ttmlReview.downloadAudioTitle",
							"Search and download audio using the in-app downloader (Beta)",
						)}
						style={{ cursor: "pointer" }}
					>
						<ArrowDownload16Regular />
						{t("ttmlReview.downloadAudio", "Download Audio")}
						<Badge color="orange" size="1" variant="soft">
							Beta
						</Badge>
					</Button>

					<Button
						size="1"
						variant="soft"
						color="gray"
						onClick={() => setSavedReviewsOpen(true)}
						title={t("ttmlReview.savedReviewsTitle", "Open saved reviews")}
						style={{ cursor: "pointer" }}
					>
						<History16Regular />
						{t("ttmlReview.savedReviews", "Saved")}
						{savedReviews.length > 0 && (
							<Badge size="1" color="gray" variant="solid">
								{savedReviews.length}
							</Badge>
						)}
					</Button>

					<Button
						size="1"
						variant={showAiSidebar ? "solid" : "soft"}
						color={showAiSidebar ? "violet" : "gray"}
						onClick={() => setShowAiSidebar((prev) => !prev)}
						title={t("ttmlReview.aiCheckTitle", "Toggle AI Check sidebar")}
						style={{ cursor: "pointer" }}
					>
						<Bot16Regular />
						{t("ttmlReview.aiCheck", "AI Check")}
					</Button>

					{/* Export to Discord / Ticket */}
					<Button
						size="1"
						variant="solid"
						color="red"
						onClick={() => void handleCopyReview("discord")}
						style={{ fontWeight: 600, cursor: "pointer" }}
					>
						<Copy16Regular />
						{t("ttmlReview.copyForDiscord", "Copy for Discord")}
						{flags.length > 0 && ` (${flags.length})`}
					</Button>

					<Button
						size="1"
						variant="soft"
						color="red"
						onClick={() => void handleCopyReview("spicy")}
						style={{ fontWeight: 600, cursor: "pointer" }}
					>
						<Copy16Regular />
						{t("ttmlReview.copyForTicket", "Copy for Ticket")}
						{flags.length > 0 && ` (${flags.length})`}
					</Button>

					{/* More Actions Dropdown */}
					<DropdownMenu.Root>
						<DropdownMenu.Trigger>
							<Button
								size="1"
								variant="soft"
								color="gray"
								style={{ cursor: "pointer" }}
							>
								{t("ttmlReview.more", "More")}
								<ChevronDown12Regular />
							</Button>
						</DropdownMenu.Trigger>
						<DropdownMenu.Content align="end" size="1">
							<DropdownMenu.Item onSelect={loadCurrentProject}>
								<Sparkle16Regular />
								{t("ttmlReview.currentProject", "Current Project")}
							</DropdownMenu.Item>
							{trackInfo?.sourceType !== "current-project" &&
								reviewLines.length > 0 && (
									<DropdownMenu.Item onSelect={handleImportToEditor}>
										<Edit16Regular />
										{t("ttmlReview.openInEditor", "Open in Editor")}
									</DropdownMenu.Item>
								)}
							<DropdownMenu.Separator />
							<DropdownMenu.Item
								disabled={reviewLines.length === 0}
								onSelect={handleSaveReview}
							>
								<Save16Regular />
								{t("ttmlReview.saveReview", "Save")}
							</DropdownMenu.Item>
							<DropdownMenu.Item onSelect={() => void handleDownloadMarkdown()}>
								<ArrowDownload16Regular />
								{t("ttmlReview.saveMdShort", "Save .md")}
							</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>

					<Button
						size="1"
						variant="soft"
						color="gray"
						onClick={() => setToolMode(ToolMode.Edit)}
						title={t("ttmlReview.exitReview", "Exit Review (Return to Editor)")}
					>
						<DismissRegular />
						{t("ttmlReview.exitReviewShort", "Exit Review")}
					</Button>
				</Flex>
			</Flex>

			{/* Secondary Toolbar: Options, Zoom, Presets, Stats */}
			<Flex
				justify="between"
				align="center"
				px="4"
				py="2"
				style={{
					borderBottom: "1px solid var(--gray-a3)",
					backgroundColor: "var(--gray-a1)",
					fontSize: 12,
					flexShrink: 0,
				}}
			>
				<Flex align="center" gap="3">
					<Text size="1" color="gray">
						{flags.length > 0
							? `${flags.length} flag${flags.length > 1 ? "s" : ""}${
									writerFlags.length > 0
										? ` (${flaggedLineIndices.size} line${
												flaggedLineIndices.size === 1 ? "" : "s"
											}, ${writerFlags.length} writer${
												writerFlags.length === 1 ? "" : "s"
											})`
										: ` across ${flaggedLineIndices.size} line${
												flaggedLineIndices.size > 1 ? "s" : ""
											}`
								}`
							: t(
									"ttmlReview.noFlags",
									"No flags yet. Click words or writers to flag.",
								)}
					</Text>
					{trackInfo?.songwriters && trackInfo.songwriters.length > 0 && (
						<Text size="1" color="gray">
							• Written by {trackInfo.songwriters.join(", ")}
						</Text>
					)}
				</Flex>

				<Flex align="center" gap="4">
					{/* Text Zoom */}
					<Flex align="center" gap="1">
						<Text size="1" color="gray">
							Zoom:
						</Text>
						<IconButton
							size="1"
							variant="soft"
							color="gray"
							onClick={() => setZoom((z) => Math.max(0.8, +(z - 0.1).toFixed(1)))}
							title="Zoom Out"
						>
							<ZoomOut16Regular />
						</IconButton>
						<Text size="1" style={{ minWidth: 32, textAlign: "center" }}>
							{Math.round(zoom * 100)}%
						</Text>
						<IconButton
							size="1"
							variant="soft"
							color="gray"
							onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.1).toFixed(1)))}
							title="Zoom In"
						>
							<ZoomIn16Regular />
						</IconButton>
						{zoom !== 1.0 && (
							<IconButton
								size="1"
								variant="soft"
								color="gray"
								onClick={() => setZoom(1.0)}
								title="Reset Zoom"
							>
								<ArrowClockwise16Regular />
							</IconButton>
						)}
					</Flex>

					{/* Line numbers in export */}
					<Flex align="center" gap="2">
						<Switch
							size="1"
							id="chk-review-linenum"
							checked={includeLineNumbers}
							onCheckedChange={setIncludeLineNumbers}
						/>
						<Text as="label" htmlFor="chk-review-linenum" size="1" color="gray">
							{t("ttmlReview.lineNumbers", "Line numbers")}
						</Text>
					</Flex>

					{/* Cache review audio locally */}
					<Tooltip
						content={t(
							"ttmlReview.cacheAudioTooltip",
							"Save downloaded review audio locally so reopening a review won't redownload it",
						)}
					>
						<Flex align="center" gap="2">
							<Switch
								size="1"
								id="chk-review-cache-audio"
								checked={cacheReviewAudio}
								onCheckedChange={setCacheReviewAudio}
							/>
							<Text
								as="label"
								htmlFor="chk-review-cache-audio"
								size="1"
								color="gray"
							>
								{t("ttmlReview.cacheAudio", "Cache audio")}
							</Text>
						</Flex>
					</Tooltip>

					{/* Romaji toggle - only shown when track contains romanized lyrics */}
					{hasAnyRomaji && (
						<Flex align="center" gap="2">
							<Switch
								size="1"
								id="chk-review-romaji"
								checked={showRomaji}
								onCheckedChange={setShowRomaji}
							/>
							<Text as="label" htmlFor="chk-review-romaji" size="1" color="gray">
								{t("ttmlReview.showRomaji", "Romaji")}
							</Text>
						</Flex>
					)}
				</Flex>
			</Flex>

			{/* Main Lyrics Area & Live Preview Split */}
			<Flex
				flexGrow="1"
				direction="row"
				style={{
					minHeight: 0,
					overflow: "hidden",
					width: "100%",
				}}
			>
				{/* Left side: Review Lines Inspector */}
				<Box
					style={{
						flex: "1 1 0",
						minWidth: 0,
						height: "100%",
						overflow: "hidden",
						display: "flex",
						flexDirection: "column",
						borderRight: showPreview ? "1px solid var(--gray-a4)" : "none",
					}}
					onDragOver={(e) => e.preventDefault()}
					onDrop={handleDrop}
				>
					<ScrollArea type="always" scrollbars="vertical" style={{ height: "100%" }}>
						<Box
							px="4"
							py="4"
							style={{
								width: "100%",
								minWidth: "100%",
								boxSizing: "border-box",
								maxWidth: showPreview ? "none" : 960,
								margin: "0 auto",
							}}
						>
							{reviewLines.length === 0 ? (
								<Flex
									direction="column"
									align="center"
									justify="center"
									py="9"
									gap="3"
									style={{ textAlign: "center" }}
								>
									<Flex
										align="center"
										justify="center"
										style={{
											width: 64,
											height: 64,
											borderRadius: 32,
											backgroundColor: "var(--gray-a3)",
											color: "var(--gray-10)",
										}}
									>
										<Flag20Regular style={{ width: 32, height: 32 }} />
									</Flex>
									<Heading size="4">
										{t("ttmlReview.emptyPromptTitle", "Ready to review TTML")}
									</Heading>
									<Text size="2" color="gray" style={{ maxWidth: 420 }}>
										{t(
											"ttmlReview.emptyPromptDesc",
											"Load the current lyrics from the editor or open any TTML file to start proofreading, raising flags, and exporting to Discord.",
										)}
									</Text>
									<Flex gap="3" mt="2">
										<Button
											size="2"
											variant="solid"
											color="indigo"
											onClick={loadCurrentProject}
										>
											<Sparkle16Regular />
											{t("ttmlReview.loadCurrentProject", "Review Current Project")}
										</Button>
										<Button
											size="2"
											variant="soft"
											onClick={() => fileInputRef.current?.click()}
										>
											<FolderOpen16Regular />
											{t("ttmlReview.chooseFile", "Choose TTML File")}
										</Button>
									</Flex>
								</Flex>
							) : (
								<Flex direction="column" gap="2">
									{/* Songwriters Card */}
									<Card
										size="1"
										style={{
											marginBottom: 4,
											padding: "10px 14px",
											backgroundColor:
												writerFlags.length > 0
													? "var(--red-a2)"
													: "var(--color-panel, var(--gray-a2))",
											border:
												writerFlags.length > 0
													? "1px solid var(--red-a6)"
													: "1px solid var(--gray-a4)",
											borderLeft:
												writerFlags.length > 0
													? "4px solid var(--red-9)"
													: undefined,
											borderRadius: "var(--global-radius, var(--radius-3))",
											boxShadow:
												"var(--base-card-surface-box-shadow, 0 1px 3px rgba(0,0,0,0.1))",
										}}
									>
										<Flex justify="between" align="center" wrap="wrap" gap="2">
											<Flex align="center" gap="2" wrap="wrap">
												<Text size="1" color="gray" weight="bold">
													{t("ttmlReview.songwriters", "SONGWRITERS:")}
												</Text>
												{trackInfo?.songwriters &&
												trackInfo.songwriters.length > 0 ? (
													trackInfo.songwriters.map((writer, wIdx) => {
														const writerFlag = flags.find(
															(f) =>
																(f.targetType === "writer" ||
																	f.lineIndex < 0) &&
																(f.writerName === writer ||
																	f.quotedText === writer),
														);
														return (
															<Badge
																key={wIdx}
																size="2"
																variant={writerFlag ? "solid" : "surface"}
																color={writerFlag ? "red" : "gray"}
																style={{
																	cursor: "pointer",
																	fontFamily:
																		"var(--editor-font-family, inherit)",
																}}
																onClick={() =>
																	openWriterFlagSheet(writer, writerFlag)
																}
																title={
																	writerFlag
																		? `${getFlagLabel(writerFlag)}: ${
																				writerFlag.notes ||
																				writerFlag.autoNote ||
																				"Flagged"
																			}`
																		: t(
																				"ttmlReview.clickToFlagWriter",
																				"Click to flag this writer",
																			)
																}
															>
																{writerFlag && (
																	<Warning16Filled
																		style={{
																			width: 12,
																			height: 12,
																			marginRight: 4,
																		}}
																	/>
																)}
																{writer}
															</Badge>
														);
													})
												) : (
													<Text
														size="1"
														color="gray"
														style={{ fontStyle: "italic" }}
													>
														{t(
															"ttmlReview.noWritersListed",
															"None listed in TTML metadata",
														)}
													</Text>
												)}
											</Flex>

											<Flex align="center" gap="2">
												{writerFlags.length > 0 && (
													<Badge color="red" size="1" variant="soft">
														<Warning16Filled
															style={{ width: 12, height: 12 }}
														/>
														{writerFlags.length}{" "}
														{writerFlags.length === 1 ? "flag" : "flags"}
													</Badge>
												)}
												<Button
													size="1"
													variant="ghost"
													color="gray"
													onClick={() => openWriterFlagSheet("", undefined)}
													style={{ cursor: "pointer", fontSize: 11 }}
												>
													<Flag20Regular
														style={{ width: 13, height: 13 }}
													/>
													{t("ttmlReview.flagWriter", "Flag Writer...")}
												</Button>
											</Flex>
										</Flex>

										{/* Inline Writer Flags Display */}
										{writerFlags.length > 0 && (
											<Flex direction="column" gap="1" mt="2">
												{writerFlags.map((flag) => (
													<Card
														key={flag.id}
														size="1"
														style={{
															backgroundColor: "var(--red-a2)",
															border: "1px solid var(--red-a5)",
															borderRadius: "var(--radius-2)",
															padding: "6px 10px",
															textAlign: "left",
														}}
													>
														<Flex
															justify="between"
															align="center"
															gap="2"
														>
															<Flex
																align="center"
																gap="2"
																wrap="wrap"
															>
																<Badge
																	color="red"
																	size="1"
																	variant="solid"
																>
																	{getFlagLabel(flag)}
																</Badge>
																<Text
																	size="1"
																	weight="bold"
																	style={{
																		color: "var(--red-11)",
																		fontFamily:
																			"var(--editor-font-family, inherit)",
																	}}
																>
																	"
																	{flag.writerName ||
																		flag.quotedText ||
																		"Songwriter"}
																	"
																</Text>
																{(flag.notes || flag.autoNote) && (
																	<Text
																		size="1"
																		color="gray"
																		style={{ fontStyle: "italic" }}
																	>
																		({flag.notes || flag.autoNote})
																	</Text>
																)}
															</Flex>
															<Flex align="center" gap="1">
																<Button
																	size="1"
																	variant="ghost"
																	color="gray"
																	onClick={() =>
																		openWriterFlagSheet(
																			flag.writerName || flag.quotedText,
																			flag,
																		)
																	}
																>
																	{t("common.edit", "Edit")}
																</Button>
																<Button
																	size="1"
																	variant="ghost"
																	color="red"
																	onClick={() => handleDeleteFlag(flag.id)}
																>
																	{t("common.remove", "Remove")}
																</Button>
															</Flex>
														</Flex>
													</Card>
												))}
											</Flex>
										)}
									</Card>

									{reviewLines.map((line, lineIdx) => {
										const hasFlag = flaggedLineIndices.has(lineIdx);
										const isPlaying = activePlayingLineIndex === lineIdx;
										const isDuet = !!line.isDuet;
										const lineFlags = flags.filter(
											(f) => f.lineIndex === lineIdx,
										);

										const isThisLineSelected =
											selectedSection?.lineIndex === lineIdx;
										const selectedWordsList = isThisLineSelected
											? (line.words || [])
													.slice(
														selectedSection.startIndex,
														selectedSection.endIndex + 1,
													)
													.filter((w) => w.word.trim().length > 0)
											: [];
										const selectedWordCount = selectedWordsList.length;

										return (
											<Box
												key={line.id}
												ref={isPlaying ? activeLineRef : undefined}
												style={{
													fontFamily: "var(--editor-font-family, inherit)",
													position: "relative",
													minWidth: 0,
													maxWidth: "100%",
													padding: "10px 14px",
													borderRadius: "var(--global-radius, var(--radius-3))",
													backgroundColor: isPlaying
														? "var(--accent-a3)"
														: hasFlag
															? "var(--red-a2)"
															: "var(--color-panel, var(--gray-a2))",
													border: isPlaying
														? "1px solid var(--accent-a8)"
														: hasFlag
															? "1px solid var(--red-a6)"
															: "1px solid var(--gray-a4)",
													borderLeft:
														!isDuet && hasFlag
															? "4px solid var(--red-9)"
															: undefined,
													borderRight:
														isDuet && hasFlag
															? "4px solid var(--red-9)"
															: undefined,
													boxShadow: isPlaying
														? "0 0 8px var(--accent-a4)"
														: "var(--base-card-surface-box-shadow, 0 1px 3px rgba(0,0,0,0.1))",
													marginLeft:
														isDuet && hasAnyDuetLines ? "18%" : undefined,
													marginRight:
														!isDuet && hasAnyDuetLines ? "18%" : undefined,
													transition:
														"background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease",
												}}
											>
												{/* Line Header: Timing, Line #, Voice badges, Flag Line button */}
												<Flex justify="between" align="center" mb="2">
													<Flex align="center" gap="2">
														<Button
															size="1"
															variant="surface"
															color={isPlaying ? "accent" : "gray"}
															style={{
																fontVariantNumeric: "tabular-nums",
																fontSize: 11,
																padding: "2px 8px",
																borderRadius: "var(--radius-2)",
																cursor: "pointer",
															}}
															onClick={() => seekToLine(line)}
															title={t(
																"ttmlReview.playFromHere",
																"Seek & play from this line",
															)}
														>
															<Play12Filled />
															{formatTimestampClock(line.startTime)}
														</Button>

														<Badge
															size="1"
															variant="soft"
															color="gray"
															style={{
																cursor: "pointer",
																fontSize: 10,
																fontVariantNumeric: "tabular-nums",
															}}
															onClick={() => jumpToEditorLine(lineIdx)}
															title={t(
																"ttmlReview.editInEditor",
																"Jump to this line in Editor",
															)}
														>
															#{line.lineNumber}
														</Badge>

														{line.isBg && (
															<Badge size="1" color="gray" variant="surface">
																BG
															</Badge>
														)}
														{line.voice &&
															line.voice !== "v1" &&
															line.voice !== "v2" && (
																<Badge size="1" color="blue" variant="surface">
																	{line.voice}
																</Badge>
															)}
													</Flex>

													<Flex align="center" gap="1">
														{hasFlag && (
															<Badge size="1" color="red" variant="soft">
																<Warning16Filled style={{ width: 12, height: 12 }} />
																{lineFlags.length}{" "}
																{lineFlags.length === 1 ? "flag" : "flags"}
															</Badge>
														)}
														{isThisLineSelected && selectedWordCount > 0 && (
															<Tooltip
																content={t(
																	"ttmlReview.flagSelectionTooltip",
																	"Flag currently selected words",
																)}
															>
																<Button
																	size="1"
																	variant="solid"
																	color="red"
																	style={{ cursor: "pointer", fontSize: 11 }}
																	onClick={() => {
																		const matchingFlag = lineFlags.find(
																			(f) =>
																				(selectedSection.startIndex >=
																					f.startWordIndex &&
																					selectedSection.endIndex <=
																						f.endWordIndex) ||
																				(f.startWordIndex >=
																					selectedSection.startIndex &&
																					f.endWordIndex <=
																						selectedSection.endIndex),
																		);
																		openFlagSheet(
																			lineIdx,
																			selectedSection.startIndex,
																			selectedSection.endIndex,
																			matchingFlag,
																		);
																	}}
																>
																	<Flag20Regular
																		style={{ width: 13, height: 13 }}
																	/>
																	{selectedSection.startIndex ===
																	selectedSection.endIndex
																		? t(
																				"ttmlReview.flagSelectedWord",
																				"Flag Selected Word",
																			)
																		: t(
																				"ttmlReview.flagSelectedSection",
																				`Flag Selected (${selectedWordCount} words)`,
																			)}
																</Button>
															</Tooltip>
														)}
														<Tooltip
															content={t(
																"ttmlReview.flagLine",
																"Flag entire line",
															)}
														>
															<Button
																size="1"
																variant="ghost"
																color="gray"
																style={{ cursor: "pointer", fontSize: 11 }}
																onClick={() =>
																	openFlagSheet(
																		lineIdx,
																		0,
																		Math.max(
																			0,
																			(line.words?.length || 1) - 1,
																		),
																	)
																}
															>
																<Flag20Regular
																	style={{ width: 13, height: 13 }}
																/>
																{t("ttmlReview.flagLineShort", "Flag Line")}
															</Button>
														</Tooltip>
													</Flex>
												</Flex>

												{/* Words List with Chip Aesthetic */}
												<Flex
													wrap="wrap"
													align="center"
													justify={isDuet ? "end" : "start"}
													gap="1"
													onMouseMove={handleContainerMouseMove}
													style={{
														fontSize: `${15 * zoom}px`,
														lineHeight: 1.6,
														padding: "4px 0",
													}}
												>
													<LineWordsList
														line={line}
														lineIdx={lineIdx}
														lineFlags={lineFlags}
														isPlaying={isPlaying}
														isAudioPlaying={isAudioPlaying}
														selectedSection={selectedSection}
														handleWordMouseDown={handleWordMouseDown}
														handleWordMouseEnter={handleWordMouseEnter}
														openFlagSheet={openFlagSheet}
														t={t}
													/>
												</Flex>

												{/* Inline Diagnostic Flags Display */}
												{lineFlags.length > 0 && (
													<Flex
														direction="column"
														gap="1"
														mt="2"
														style={{ maxWidth: "100%" }}
													>
														{lineFlags.map((flag) => (
															<Card
																key={flag.id}
																size="1"
																style={{
																	backgroundColor: "var(--red-a2)",
																	border: "1px solid var(--red-a5)",
																	borderRadius: "var(--radius-2)",
																	padding: "6px 10px",
																	textAlign: "left",
																}}
															>
																<Flex
																	justify="between"
																	align="center"
																	gap="2"
																>
																	<Flex
																		align="center"
																		gap="2"
																		wrap="wrap"
																	>
																		<Badge
																			color="red"
																			size="1"
																			variant="solid"
																		>
																			{getFlagLabel(flag)}
																		</Badge>
																		<Text
																			size="1"
																			weight="bold"
																			style={{
																				color: "var(--red-11)",
																				fontFamily:
																					"var(--editor-font-family, inherit)",
																			}}
																		>
																			"{flag.quotedText}"
																		</Text>
																		{(flag.notes || flag.autoNote) && (
																			<Text
																				size="1"
																				color="gray"
																				style={{
																					fontStyle: "italic",
																				}}
																			>
																				({flag.notes || flag.autoNote})
																			</Text>
																		)}
																	</Flex>
																	<Flex align="center" gap="1">
																		<Button
																			size="1"
																			variant="ghost"
																			color="gray"
																			onClick={() =>
																				openFlagSheet(
																					lineIdx,
																					flag.startWordIndex,
																					flag.endWordIndex,
																					flag,
																				)
																			}
																		>
																			{t("common.edit", "Edit")}
																		</Button>
																		<Button
																			size="1"
																			variant="ghost"
																			color="red"
																			onClick={() =>
																				handleDeleteFlag(flag.id)
																			}
																		>
																			{t("common.remove", "Remove")}
																		</Button>
																	</Flex>
																</Flex>
															</Card>
														))}
													</Flex>
												)}

												{/* Optional Romaji line */}
												{showRomaji && line.roman && (
													<Text
														size="1"
														color="gray"
														style={{
															fontStyle: "italic",
															opacity: 0.75,
															display: "block",
															marginTop: 4,
															textAlign: isDuet ? "right" : "left",
															fontFamily:
																"var(--editor-font-family, inherit)",
														}}
													>
														{line.roman}
													</Text>
												)}
											</Box>
										);
									})}
								</Flex>
							)}
						</Box>
					</ScrollArea>
				</Box>

				{/* Right side: Live Preview */}
				{showPreview && (
					<ResizablePanel
						widthAtom={ttmlReviewPreviewWidthAtom}
						minWidth={300}
						maxWidth={900}
					>
						<div
							style={{
								width: "100%",
								height: "100%",
								position: "relative",
								overflow: "hidden",
								backgroundColor: "var(--color-panel-solid, #0b0b0d)",
							}}
						>
							<PreviewModeSwitcher
								isPanel
								lyricsOverride={activePreviewLyrics}
							/>
						</div>
					</ResizablePanel>
				)}

				{/* Optional AI Check Sidebar */}
				{showAiSidebar && (
					<Box
						style={{
							width: 340,
							minWidth: 280,
							maxWidth: "40vw",
							height: "100%",
							flexShrink: 0,
							overflow: "hidden",
							backgroundColor: "var(--color-background, var(--editor-bg, #0b0b0d))",
						}}
					>
						<AiSidebar
							lyricsOverride={activePreviewLyrics}
							onClose={() => setShowAiSidebar(false)}
							onFlagIssue={handleFlagAiIssue}
							onAutoFlagIssues={handleAutoFlagAiIssues}
						/>
					</Box>
				)}
			</Flex>

			{/* Hidden File Inputs */}
			<input
				type="file"
				ref={fileInputRef}
				accept=".ttml,.xml,application/xml,text/xml"
				style={{ display: "none" }}
				onChange={handleFileSelect}
			/>

			{/* Saved Reviews Dialog */}
			<Dialog.Root open={savedReviewsOpen} onOpenChange={setSavedReviewsOpen}>
				<Dialog.Content
					style={{
						width: "min(620px, calc(100vw - 32px))",
						maxWidth: 620,
						padding: 0,
						overflow: "hidden",
						borderRadius: "var(--radius-4)",
						backgroundColor: "var(--color-panel-solid)",
						border: "1px solid var(--gray-a5)",
					}}
				>
					<Flex
						justify="between"
						align="center"
						px="4"
						py="3"
						style={{
							borderBottom: "1px solid var(--gray-a4)",
							backgroundColor: "var(--gray-a2)",
						}}
					>
						<Heading size="3">
							{t("ttmlReview.savedReviewsHeading", "Saved Reviews")}
						</Heading>
						<Dialog.Close>
							<IconButton
								variant="ghost"
								color="gray"
								size="1"
								style={{ cursor: "pointer" }}
								aria-label={t("common.close", "Close")}
							>
								<DismissRegular />
							</IconButton>
						</Dialog.Close>
					</Flex>
					<ScrollArea
						type="auto"
						scrollbars="vertical"
						style={{ maxHeight: "65vh" }}
					>
						<Flex direction="column" gap="2" p="4">
							{savedReviews.length === 0 ? (
								<Text size="2" color="gray" style={{ textAlign: "center", padding: "24px 0" }}>
									{t(
										"ttmlReview.noSavedReviews",
										"No saved reviews yet. Click Save in the toolbar to keep a review for later.",
									)}
								</Text>
							) : (
								savedReviews.map((saved) => (
									<Card
										key={saved.id}
										size="1"
										style={{
											backgroundColor: "var(--gray-a2)",
											border: "1px solid var(--gray-a4)",
										}}
									>
										<Flex justify="between" align="center" gap="3">
											<Flex direction="column" gap="1" style={{ minWidth: 0 }}>
												<Text
													size="2"
													weight="bold"
													style={{
														overflow: "hidden",
														textOverflow: "ellipsis",
														whiteSpace: "nowrap",
													}}
												>
													{saved.title}
												</Text>
												<Text size="1" color="gray">
													{saved.artist} • {saved.lines.length} lines •{" "}
													{new Date(saved.savedAt).toLocaleString()}
												</Text>
											</Flex>
											<Flex align="center" gap="2" style={{ flexShrink: 0 }}>
												<Badge
													color={saved.flags.length > 0 ? "red" : "gray"}
													size="1"
													variant="soft"
												>
													{saved.flags.length}{" "}
													{saved.flags.length === 1 ? "flag" : "flags"}
												</Badge>
												<Button
													size="1"
													variant="soft"
													style={{ cursor: "pointer" }}
													onClick={() => handleLoadSavedReview(saved)}
												>
													{t("common.open", "Open")}
												</Button>
												<IconButton
													size="1"
													variant="ghost"
													color="red"
													style={{ cursor: "pointer" }}
													onClick={() => handleDeleteSavedReview(saved.id)}
													aria-label={t("common.delete", "Delete")}
												>
													<Delete16Regular />
												</IconButton>
											</Flex>
										</Flex>
									</Card>
								))
							)}
						</Flex>
					</ScrollArea>
				</Dialog.Content>
			</Dialog.Root>

			{/* Flag Edit Sheet */}
			<FlagEditSheet
				isOpen={flagSheetOpen}
				onClose={() => setFlagSheetOpen(false)}
				onSave={handleSaveFlag}
				onDelete={handleDeleteFlag}
				initialFlag={editingFlag}
				quotedText={activeQuotedText}
				lineIndex={activeLineIndex}
				startWordIndex={activeStartWordIndex}
				endWordIndex={activeEndWordIndex}
				lineWords={reviewLines[activeLineIndex]?.words}
				targetType={activeTargetType}
				writerName={activeWriterName}
				availableWriters={trackInfo?.songwriters || []}
			/>
		</Box>
	);
};

export default TTMLReviewView;
