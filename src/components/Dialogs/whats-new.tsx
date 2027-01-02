import {
	ArrowAutofitWidth20Regular,
	ArrowDownload24Regular,
	ArrowSync20Regular,
	BookOpen20Regular,
	BoxRegular,
	Broom20Regular,
	CheckboxChecked20Regular,
	CheckmarkCircleRegular,
	CloudArrowUp20Regular,
	Color24Regular,
	CopyRegular,
	Cut20Regular,
	DesktopPulseRegular,
	DismissRegular,
	DocumentText24Regular,
	Flag20Regular,
	FlashRegular,
	FullScreenMaximize20Regular,
	Globe20Regular,
	History20Regular,
	InfoRegular,
	Keyboard20Regular,
	LinkMultiple20Regular,
	LocalLanguageRegular,
	MusicNote1Regular,
	MusicNote220Regular,
	People20Regular,
	Person20Regular,
	RecordRegular,
	Search20Regular,
	ShieldCheckmarkRegular,
	Sparkle24Regular,
	StarRegular,
	Tag20Regular,
	TaskListLtrRegular,
	TextGrammarCheckmark20Regular,
	TextGrammarWand20Regular,
	TextT24Regular,
	TimerRegular,
	TranslateRegular,
	WindowRegular,
} from "@fluentui/react-icons";
import {
	Badge,
	Box,
	Button,
	Dialog,
	Flex,
	Grid,
	Heading,
	IconButton,
	Popover,
	ScrollArea,
	Text,
	TextField,
} from "@radix-ui/themes";
import { useAtom } from "jotai";
import { type ReactNode, useMemo, useState } from "react";
import { whatsNewDialogAtom } from "$/states/dialogs.ts";

type FeatureCategory =
	| "editor"
	| "sync"
	| "ai-review"
	| "import-tools"
	| "preview-looks"
	| "workspace";

type RadixColor =
	| "crimson"
	| "indigo"
	| "cyan"
	| "pink"
	| "grass"
	| "orange"
	| "violet"
	| "teal"
	| "ruby"
	| "green"
	| "amber"
	| "purple"
	| "blue"
	| "red"
	| "gold";

interface FeatureItem {
	title: string;
	category: FeatureCategory;
	description: string;
	where: string;
	info: string;
	icon: ReactNode;
	color: RadixColor;
}

const CATEGORIES: { id: "all" | FeatureCategory; label: string }[] = [
	{ id: "all", label: "All" },
	{ id: "editor", label: "Editor & Lyrics" },
	{ id: "sync", label: "Timing & Audio" },
	{ id: "ai-review", label: "AI & Review" },
	{ id: "import-tools", label: "Import & Sources" },
	{ id: "preview-looks", label: "Preview & Themes" },
	{ id: "workspace", label: "Workspace & Shortcuts" },
];

const CATEGORY_META: Record<
	FeatureCategory,
	{ title: string; color: RadixColor }
> = {
	editor: { title: "Editor & Lyrics", color: "violet" },
	sync: { title: "Timing & Audio Engine", color: "cyan" },
	"ai-review": { title: "AI, Review & Verification", color: "crimson" },
	"import-tools": { title: "Import, Sources & Workflow Tools", color: "green" },
	"preview-looks": { title: "Preview & Visual Customization", color: "pink" },
	workspace: { title: "Workspace, Cloud & Shortcuts", color: "indigo" },
};

const FEATURES: FeatureItem[] = [
	// ── Editor & Lyrics ──
	{
		title: "Syllable & Word Editing",
		category: "editor",
		description:
			"Edit individual words and syllables directly with connected word groups, per-word romanization, obscene word flags, and compact whitespace chips.",
		where: "Edit Tab",
		icon: <TextT24Regular />,
		color: "violet",
		info: "Click or select any word in Edit mode to adjust its text, split boundaries, romanization, or explicit status from the Edit ribbon.",
	},
	{
		title: "Transcription / Text Mode",
		category: "editor",
		description:
			"Edit full lyrics and syllable splits (| or /, plus [bg] for background lines) in a plain-text view while LCS anchoring preserves existing timestamps.",
		where: "Edit Ribbon · Text Mode",
		icon: <DocumentText24Regular />,
		color: "indigo",
		info: "Toggle Transcription Mode from the document icon in the Edit ribbon to quickly edit text or splits across the entire song without losing timing.",
	},
	{
		title: "Multi-Language Auto Segmentation",
		category: "editor",
		description:
			"Dictionary-backed syllabification engines for English (Prosodic + exception dictionary), Japanese, Chinese, Korean, Spanish, French, German, Italian, Portuguese, Polish, Russian, and Indonesian.",
		where: "Tools → Auto Segment",
		icon: <Cut20Regular />,
		color: "cyan",
		info: "Auto Segment suggests an engine based on detected lyric language, and Segmentation Tools also includes Ruby and Advanced Segmentation dialogs.",
	},
	{
		title: "Learned Splits & Split Memory",
		category: "editor",
		description:
			"Save manual word split boundaries once and reuse them automatically across future auto-segmentations, with persistent Split Word dialog options.",
		where: "Tools → Segmentation Tools → Learned Splits",
		icon: <CheckmarkCircleRegular />,
		color: "grass",
		info: "Enable 'Remember split' in the Split Word dialog to teach the segmenter how you prefer specific words broken into syllables.",
	},
	{
		title: "Combine Words Across Lyrics",
		category: "editor",
		description:
			"Merge split words or adjacent tokens with a live preview, optionally applying across every matching sequence with case and punctuation toggles.",
		where: "Selection → Combine Words",
		icon: <CheckmarkCircleRegular />,
		color: "teal",
		info: "Select two or more adjacent words and open Combine Words to merge only that spot or every matching phrase in the project.",
	},
	{
		title: "Automatic Multilingual Phonetics",
		category: "editor",
		description:
			"Generate contextual Japanese Romaji, Mandarin Pinyin (with tone marks), Cantonese Jyutping, and Korean Romanization onto lines and individual syllables.",
		where: "Edit Ribbon · Phonetics",
		icon: <TranslateRegular />,
		color: "cyan",
		info: "Select lines or words, open Advanced controls in the Edit ribbon, choose Auto Detect or a language, and click Romanize.",
	},
	{
		title: "Auxiliary Translation & Romanization",
		category: "editor",
		description:
			"Display and edit per-line translations, per-line romanization, and per-word romanization inputs inline inside the editor.",
		where: "Edit Ribbon · Auxiliary Line Display",
		icon: <LocalLanguageRegular />,
		color: "purple",
		info: "Toggle Show Translation Line, Show Romanization Line, and Show Per-Word Romanization under Advanced in the Edit ribbon.",
	},
	{
		title: "Sections, Vocalists & Multi-Voice Lanes",
		category: "editor",
		description:
			"Categorize song sections ([Verse], [Chorus], [Bridge]), assign vocalist names, set custom voice IDs (v1–v1000+), and mark background, duet, or ignore-sync lines.",
		where: "Edit Ribbon · Line & Section",
		icon: <People20Regular />,
		color: "pink",
		info: "Also run Tools → Auto Duet Based on Singer to automatically assign alternating vocal voices from section vocalist metadata.",
	},
	{
		title: "Lyric Line Copy & Paste",
		category: "editor",
		description:
			"Copy one or multiple lyric lines with Cmd/Ctrl+C and paste them directly underneath with Cmd/Ctrl+V, keeping section metadata and generating new IDs.",
		where: "Edit Tab · Cmd/Ctrl+C & Cmd/Ctrl+V",
		icon: <CopyRegular />,
		color: "teal",
		info: "Repeated pastes automatically advance your selection downward so duplicating choruses takes seconds.",
	},
	{
		title: "Find, Replace & Smart Selection",
		category: "editor",
		description:
			"Search and replace words or romanization across the project, invert line selections, or select every word matching your current selection.",
		where: "Edit Menu",
		icon: <Search20Regular />,
		color: "blue",
		info: "Use Edit → Find / Replace or 'Select words matching selection' to fix recurring lyric typos in one pass.",
	},
	{
		title: "Urban Dictionary Lookup",
		category: "editor",
		description:
			"Look up unfamiliar slang or lyric phrasing directly from inside the editor without opening a browser.",
		where: "Word Context Menu",
		icon: <BookOpen20Regular />,
		color: "amber",
		info: "Right-click a word to inspect slang definitions when verifying transcription accuracy.",
	},

	// ── Timing & Audio Engine ──
	{
		title: "Word & Line Sync Modes",
		category: "sync",
		description:
			"Switch between syllable-by-syllable Word Sync and whole-line Line Sync with real-time word-level completion tracking in the top bar and ribbon.",
		where: "Time Tab · Sync Level",
		icon: <TimerRegular />,
		color: "violet",
		info: "Progress percentages track synced syllables/words across the entire song and update live as you tap.",
	},
	{
		title: "Spectrogram & Overlapping Vocal Lanes",
		category: "sync",
		description:
			"Visual waveform/spectrogram timeline with smooth Follow & Auto tracking, inline draggable timestamps, and separate overlapping vocal lanes.",
		where: "Time Tab · Audio Panel",
		icon: <DesktopPulseRegular />,
		color: "cyan",
		info: "Drag syllable boundaries directly on the spectrogram or expand the audio panel for zoomable precision.",
	},
	{
		title: "Dual Audio Tracks (Original / Vocals)",
		category: "sync",
		description:
			"Load both the original mix and an isolated vocals-only track simultaneously and switch between them on the fly while syncing.",
		where: "Bottom Audio Panel",
		icon: <MusicNote220Regular />,
		color: "blue",
		info: "Use the Audio Panel track menu to attach a vocal stem alongside the main song audio for crystal-clear timing.",
	},
	{
		title: "Millisecond Precision & Sync Offsets",
		category: "sync",
		description:
			"High-resolution interpolated timing markers (1ms precision), configurable Time & Commit offsets, Snap to Playhead, and auto-segment on line sync.",
		where: "Time Tab · Timing Adjustment",
		icon: <RecordRegular />,
		color: "teal",
		info: "Adjust reaction-time compensation via Time Offset and Commit Offset under Advanced in the Time ribbon.",
	},
	{
		title: "Time-Tab Inline Editing & Click-to-Jump",
		category: "sync",
		description:
			"Press 'E' on any line to open the inline editor in Time mode, double-click a synced word to edit text/romanization, or enable click-synced-word to seek audio.",
		where: "Time Tab · E / Double-Click",
		icon: <FlashRegular />,
		color: "orange",
		info: "Click-to-jump and double-click editing can be toggled in Time mode Display Options or Settings.",
	},
	{
		title: "Header-Free Timing & Sync Line Timestamps",
		category: "sync",
		description:
			"Copy timing blocks between matching lines or sections, snap any selected timing block to the playhead, or batch-sync line start/end timestamps.",
		where: "Tools → Sync Line Timestamps",
		icon: <ArrowSync20Regular />,
		color: "purple",
		info: "Works both with Genius section headers and with arbitrary selected line ranges.",
	},
	{
		title: "Time Shift & Time Stretch",
		category: "sync",
		description:
			"Shift all or selected timestamps forward/backward by an exact offset, or proportionally stretch every timestamp to match a new audio file's duration.",
		where: "Edit / Tools → Time Shift & Time Stretch",
		icon: <ArrowAutofitWidth20Regular />,
		color: "violet",
		info: "Time Stretch can read old and new durations straight from audio files to re-align intros, edits, or remasters.",
	},
	{
		title: "Touch Sync & Bouncy Word Indicator",
		category: "sync",
		description:
			"On-screen Touch Sync controls for pointer/touch timing plus subtle bouncing indicators on held long-duration syllables.",
		where: "Time Tab · Assistant & Display Options",
		icon: <MusicNote1Regular />,
		color: "orange",
		info: "Held-syllable indicators pause automatically during playback so they never distract while tapping.",
	},
	{
		title: "Integrated FFmpeg Audio Bridge & Latency Test",
		category: "sync",
		description:
			"Automatic FFmpeg.wasm conversion (MP3/non-standard formats to drift-free FLAC/MP3) plus an interactive audio-visual Latency Test.",
		where: "Tools → Latency Test",
		icon: <TimerRegular />,
		color: "blue",
		info: "Calibrate your Bluetooth/speaker delay with Latency Test and apply the measured offset automatically.",
	},

	// ── AI, Review & Verification ──
	{
		title: "AI Proofreading Checker & Auto-Flag",
		category: "ai-review",
		description:
			"Structured AI proofreading sidebar detecting spelling errors, bad syllable splits, capitalization, punctuation, and misheard words—with 1-click Auto-Flag.",
		where: "TitleBar AI Toggle · Settings → AI",
		icon: <Sparkle24Regular />,
		color: "crimson",
		info: "Includes built-in 1-click presets for OpenAI, Google Gemini, OpenRouter, Groq, DeepSeek, and local Ollama.",
	},
	{
		title: "TTML Review Mode & Saved Reviews",
		category: "ai-review",
		description:
			"Dedicated side-by-side review workspace with live preview, editable spectrogram, multi-word/section flagging, songwriter credit checks, Saved Reviews, and Discord / Spicy markdown export.",
		where: "Tools → Review TTML (Cmd/Ctrl+Shift+R)",
		icon: <Flag20Regular />,
		color: "crimson",
		info: "Flag issues using presets (missing BG vocals, syllable splits, spelling, artist names) and toggle Discord vs Spicy format on export.",
	},
	{
		title: "Equicord & Chrome Extension Bridges",
		category: "ai-review",
		description:
			"Deep-link bridge and companion Equicord/Chrome extensions to open .ttml files straight into Review Mode, auto-download audio, and cache audio locally in IndexedDB.",
		where: "Review Mode · Companion Extensions",
		icon: <Globe20Regular />,
		color: "indigo",
		info: "Click Review on any .ttml attachment in Discord or Spicy Lyrics maker pages to launch straight into Review Mode.",
	},
	{
		title: "Grammar & Spelling Check",
		category: "ai-review",
		description:
			"Built-in grammar, casing, and spelling scanner to catch lyric typos quickly across the entire song.",
		where: "Tools → Grammar and Spelling Check",
		icon: <TextGrammarCheckmark20Regular />,
		color: "grass",
		info: "Review flagged words and apply corrections directly to your project.",
	},
	{
		title: "Censor Bad Words & Clean TTML Export",
		category: "ai-review",
		description:
			"Scan lines against customizable profanity lists and export or copy a clean, radio-ready TTML file while preserving every timestamp.",
		where: "Tools → Search Bad Words / File → Save clean version",
		icon: <Broom20Regular />,
		color: "green",
		info: "Use File → Save clean version or Save clean TTML to clipboard to generate censored variants without touching your explicit project.",
	},
	{
		title: "Pre-Export Validator",
		category: "ai-review",
		description:
			"Checks for untimed lines or overlapping timestamps before saving/exporting TTML and offers an refined compliant .ttml XML writer with 3-digit milliseconds.",
		where: "File → Save / Export TTML",
		icon: <ShieldCheckmarkRegular />,
		color: "red",
		info: "Generates clean Apple Music-style TTML XML with <iTunesMetadata>, translations, romanization, and 00:00.000 precision.",
	},

	// ── Import, Sources & Workflow Tools ──
	{
		title: "Unified Multi-Source Lyrics Import",
		category: "import-tools",
		description:
			"Import from Plain Text, Apple Music TTML, LRCLIB, Lyrically, Spotify, QQ Music, NetEase, Kugou, Kuwo, JOOX, Musixmatch, and Genius with crisp vector brand logos.",
		where: "Empty Editor · File Menu",
		icon: <TextGrammarWand20Regular />,
		color: "pink",
		info: "Includes unified punctuation normalization, CJK/Latin spacing cleanup, background-vocal detection, and clipboard TTML import/export.",
	},
	{
		title: "Genius Link Resolver & Header Detection",
		category: "import-tools",
		description:
			"Paste any Genius song or album URL without an API key to fetch tracks, metadata, and artwork, and auto-detect [Verse]/[Chorus] headers as section tags.",
		where: "Import · Album Importer · Search",
		icon: <FlashRegular />,
		color: "amber",
		info: "Also powers Genius songwriters/producers lookup inside Metadata Editor and Review Mode.",
	},
	{
		title: "Dual Media Downloader",
		category: "import-tools",
		description:
			"Search and download audio by title/artist using either the built-in downloader (FLAC-first Deezer/streaming lookup) or external yt-dlp with custom download folder support.",
		where: "Tools → Media Downloader / Download Audio",
		icon: <ArrowDownload24Regular />,
		color: "cyan",
		info: "Includes a cross-platform yt-dlp setup guide for Windows, macOS, and Linux inside the download dialog.",
	},
	{
		title: "SpotMatch (Alternate Spotify IDs)",
		category: "import-tools",
		description:
			"Discover alternate Spotify recording IDs across singles, albums, deluxe editions, and remasters with zero API keys, duration tolerance checks, and 1-click Spicy Lyrics bot export.",
		where: "Tools → SpotMatch",
		icon: <LinkMultiple20Regular />,
		color: "green",
		info: "Accessible directly from Tools or per item inside the TTML Checklist.",
	},
	{
		title: "TTML Checklist",
		category: "import-tools",
		description:
			"Persistent local queue of songs to sync or review, complete with status tracking, per-song notes, history, and direct SpotMatch integration.",
		where: "Tools → TTML Checklist",
		icon: <CheckboxChecked20Regular />,
		color: "blue",
		info: "Keep track of pending requests and completed uploads across sessions.",
	},
	{
		title: "Metadata & Album Art Editor",
		category: "import-tools",
		description:
			"Edit TTML title, artists, album, songwriters, Apple Music/Spotify/ISRC IDs, and cover art metadata cleanly.",
		where: "File / Edit → Metadata Editor",
		icon: <Tag20Regular />,
		color: "teal",
		info: "Supports syncing metadata directly from Genius or Spotify imports.",
	},
	{
		title: "Community WASM Plugin Store",
		category: "import-tools",
		description:
			"Browse, install, and run community WASM importers, exporters, and lyric processing tools directly from Settings and the Tools menu.",
		where: "Settings → Plugins · Tools Menu",
		icon: <BoxRegular />,
		color: "gold",
		info: "Installed plugin tools appear right inside the Tools menu alongside built-in utilities.",
	},

	// ── Preview & Visual Customization ──
	{
		title: "Spicy Lyrics & Multi-Engine Preview",
		category: "preview-looks",
		description:
			"Switch between Spicy Lyrics, Toxi, and AMLL preview renderers with karaoke/Simple/line-synced modes, interlude dots, duet & RTL layouts, and 144Hz+ frame interpolation.",
		where: "Preview Tab · Side Preview Panel",
		icon: <StarRegular />,
		color: "ruby",
		info: "Includes customizable bloom, wipe softness, glow animations, CJK/romanized word wrapping, and an optional FPS counter.",
	},
	{
		title: "Side Preview & Pop-Out Preview Window",
		category: "preview-looks",
		description:
			"Watch live synced lyrics in a docked Side Preview Panel while editing/timing, or pop out a dedicated standalone Preview window onto another monitor.",
		where: "TitleBar Right Controls",
		icon: <FullScreenMaximize20Regular />,
		color: "purple",
		info: "Great for dual-monitor setups or checking wrap behavior across different window sizes.",
	},
	{
		title: "Dynamic Theme Harmony, Clear Mode & Mesh BG",
		category: "preview-looks",
		description:
			"Adaptive color-scheme surface harmony in light and dark modes, frosted glass Clear mode, 60 FPS animated Mesh Gradients, album art, and custom image backgrounds.",
		where: "Settings → Appearance",
		icon: <Color24Regular />,
		color: "pink",
		info: "Fine-tune over 40 visual parameters including accent color, backdrop blur, typography, font picker, and border radii.",
	},
	{
		title: "Compact TitleBar & Toolbar Minimizer",
		category: "preview-looks",
		description:
			"Streamlined compact TitleBar with project timer, Genius shortcut, collapsible/sidebar ribbon placement, and toolbar minimizer to maximize lyric workspace height.",
		where: "TitleBar · Settings → Appearance",
		icon: <WindowRegular />,
		color: "indigo",
		info: "Collapse the ribbon bar anytime from the TitleBar toggle or dock it cleanly as a sidebar.",
	},

	// ── Workspace, Cloud & Shortcuts ──
	{
		title: "Interactive Visual Keyboard & Double-Press",
		category: "workspace",
		description:
			"Configure every shortcut on a visual interactive keyboard with live key previews, category filters, collision detection, and customizable double-tap actions.",
		where: "Settings → Keybindings",
		icon: <Keyboard20Regular />,
		color: "indigo",
		info: "Hover or press physical keys to inspect assigned actions and resolve shortcut conflicts visually.",
	},
	{
		title: "Cloud Storage & Auto-Saves",
		category: "workspace",
		description:
			"Save and open TTML projects from Cloud Storage, browse recent Auto-Saves with full history restore, and use full Undo/Redo across edits and timings.",
		where: "File Menu · Cmd/Ctrl+Z",
		icon: <CloudArrowUp20Regular />,
		color: "blue",
		info: "Recover any earlier snapshot automatically via File → Auto-Saves… even if the app closes unexpectedly.",
	},
	{
		title: "Guided Beginner Workflow",
		category: "workspace",
		description:
			"Interactive step-by-step walkthrough covering audio import, lyric cleanup, timing, credits, and export—floating cleanly or tucked into an edge tab.",
		where: "Help → Start Guide",
		icon: <TaskListLtrRegular />,
		color: "purple",
		info: "Tracks your live project state and adapts steps automatically as you progress.",
	},
	{
		title: "Discord Rich Presence & PreMiD Bridge",
		category: "workspace",
		description:
			"Share active track, editor mode (Edit, Time, Preview, Review), progress, and live timeline on Discord with per-mode customization and persistent elapsed time.",
		where: "Settings → General → Privacy",
		icon: <MusicNote1Regular />,
		color: "indigo",
		info: "Disabled by default; supports native Discord desktop RPC in Tauri and PreMiD bridge in the web app.",
	},
	{
		title: "User Profiles & Sync Stats",
		category: "workspace",
		description:
			"Inspect your local syncing statistics, completed tracks, profiles, and editing streaks in one place.",
		where: "Tools → User Profiles & Stats",
		icon: <Person20Regular />,
		color: "teal",
		info: "Tracks activity locally across sessions without requiring an account.",
	},
	{
		title: "Backup & Restore, Window Memory & i18n",
		category: "workspace",
		description:
			"Export/import portable backups (settings, keybindings, themes, projects, plugins), automatic desktop window state restore, and multi-language Crowdin translations.",
		where: "Settings → Backup / General",
		icon: <History20Regular />,
		color: "cyan",
		info: "Select individual categories when backing up or restoring, and switch UI languages anytime.",
	},
];

export function KeyFeaturesDialog() {
	const [isOpen, setIsOpen] = useAtom(whatsNewDialogAtom);
	const [search, setSearch] = useState("");
	const [activeCategory, setActiveCategory] = useState<"all" | FeatureCategory>(
		"all",
	);

	const query = search.trim().toLowerCase();

	const filtered = useMemo(() => {
		return FEATURES.filter((item) => {
			if (activeCategory !== "all" && item.category !== activeCategory) {
				return false;
			}
			if (!query) return true;
			return (
				item.title.toLowerCase().includes(query) ||
				item.description.toLowerCase().includes(query) ||
				item.where.toLowerCase().includes(query) ||
				item.info.toLowerCase().includes(query)
			);
		});
	}, [activeCategory, query]);

	const countsByCategory = useMemo(() => {
		const counts: Record<"all" | FeatureCategory, number> = {
			all: FEATURES.length,
			editor: 0,
			sync: 0,
			"ai-review": 0,
			"import-tools": 0,
			"preview-looks": 0,
			workspace: 0,
		};
		for (const item of FEATURES) {
			counts[item.category]++;
		}
		return counts;
	}, []);

	const groupedSections = useMemo(() => {
		const order: FeatureCategory[] = [
			"editor",
			"sync",
			"ai-review",
			"import-tools",
			"preview-looks",
			"workspace",
		];
		return order
			.map((cat) => ({
				category: cat,
				meta: CATEGORY_META[cat],
				items: filtered.filter((f) => f.category === cat),
			}))
			.filter((group) => group.items.length > 0);
	}, [filtered]);

	const renderFeatureCard = (f: FeatureItem) => (
		<Box
			key={f.title}
			style={{
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
				gap: "10px",
				padding: "14px",
				borderRadius: "10px",
				backgroundColor: "var(--gray-a2)",
				border: "1px solid var(--gray-a4)",
			}}
		>
			<Flex direction="column" gap="2">
				<Flex align="center" justify="between" gap="2">
					<Flex align="center" gap="2" style={{ minWidth: 0 }}>
						<Flex
							align="center"
							justify="center"
							flexShrink="0"
							style={{
								width: 30,
								height: 30,
								borderRadius: "8px",
								backgroundColor: `var(--${f.color}-a3)`,
								border: `1px solid var(--${f.color}-a5)`,
								color: `var(--${f.color}-11)`,
							}}
						>
							{f.icon}
						</Flex>
						<Heading size="2" weight="bold" style={{ lineHeight: 1.25 }}>
							{f.title}
						</Heading>
					</Flex>
					<Popover.Root>
						<Popover.Trigger>
							<IconButton
								size="1"
								variant="ghost"
								color="gray"
								style={{ cursor: "pointer", flexShrink: 0 }}
								aria-label={`More details about ${f.title}`}
							>
								<InfoRegular />
							</IconButton>
						</Popover.Trigger>
						<Popover.Content style={{ width: 310 }} size="2">
							<Flex direction="column" gap="2">
								<Text size="2" weight="bold" color={f.color}>
									{f.title}
								</Text>
								<Text size="2" color="gray" style={{ lineHeight: 1.5 }}>
									{f.info}
								</Text>
							</Flex>
						</Popover.Content>
					</Popover.Root>
				</Flex>

				<Text size="2" color="gray" style={{ lineHeight: 1.45 }}>
					{f.description}
				</Text>
			</Flex>

			<Flex align="center" justify="between" pt="1">
				<Badge
					size="1"
					variant="soft"
					color={f.color}
					style={{ fontWeight: 500 }}
				>
					{f.where}
				</Badge>
			</Flex>
		</Box>
	);

	return (
		<Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
			<Dialog.Content
				style={{
					maxWidth: 920,
					width: "92vw",
					height: "86vh",
					maxHeight: 840,
					display: "flex",
					flexDirection: "column",
					padding: "20px 22px",
				}}
			>
				<Flex justify="between" align="start" gap="3" mb="3">
					<Flex direction="column" gap="1">
						<Flex align="center" gap="2">
							<Dialog.Title mb="0" size="5">
								Key Features
							</Dialog.Title>
							<Badge size="1" variant="soft" color="indigo">
								{FEATURES.length} Tools & Capabilities
							</Badge>
						</Flex>
						<Dialog.Description asChild>
							<Text size="2" color="gray">
								Everything built into TTML Editor for editing, timing,
								reviewing, and styling Apple Music-style syllable lyrics.
							</Text>
						</Dialog.Description>
					</Flex>
					<Dialog.Close>
						<IconButton
							variant="ghost"
							color="gray"
							style={{ cursor: "pointer" }}
							aria-label="Close Key Features"
						>
							<DismissRegular />
						</IconButton>
					</Dialog.Close>
				</Flex>

				<Flex direction="column" gap="2" mb="3">
					<TextField.Root
						size="2"
						placeholder="Search features, shortcuts, tools, or menus..."
						value={search}
						onChange={(e) => setSearch(e.target.value)}
					>
						<TextField.Slot>
							<Search20Regular />
						</TextField.Slot>
						{search && (
							<TextField.Slot>
								<IconButton
									size="1"
									variant="ghost"
									color="gray"
									onClick={() => setSearch("")}
									style={{ cursor: "pointer" }}
									aria-label="Clear search"
								>
									<DismissRegular />
								</IconButton>
							</TextField.Slot>
						)}
					</TextField.Root>

					<Flex gap="2" wrap="wrap">
						{CATEGORIES.map((cat) => {
							const active = activeCategory === cat.id;
							return (
								<Button
									key={cat.id}
									size="1"
									variant={active ? "solid" : "soft"}
									color={active ? "indigo" : "gray"}
									onClick={() => setActiveCategory(cat.id)}
									style={{ cursor: "pointer", borderRadius: "999px" }}
								>
									{cat.label} ({countsByCategory[cat.id]})
								</Button>
							);
						})}
					</Flex>
				</Flex>

				<ScrollArea
					type="always"
					scrollbars="vertical"
					style={{ flex: 1, minHeight: 0 }}
				>
					<Flex direction="column" gap="5" pr="4" pb="2">
						{groupedSections.length === 0 ? (
							<Flex
								align="center"
								justify="center"
								direction="column"
								gap="2"
								py="8"
							>
								<Text size="3" weight="medium" color="gray">
									No features match &ldquo;{search}&rdquo;
								</Text>
								<Button
									size="1"
									variant="soft"
									onClick={() => {
										setSearch("");
										setActiveCategory("all");
									}}
									style={{ cursor: "pointer" }}
								>
									Reset filters
								</Button>
							</Flex>
						) : (
							groupedSections.map((group) => (
								<Flex key={group.category} direction="column" gap="2">
									<Flex align="center" gap="2" pt="1">
										<Heading size="3" color={group.meta.color}>
											{group.meta.title}
										</Heading>
										<Badge size="1" variant="outline" color={group.meta.color}>
											{group.items.length}
										</Badge>
									</Flex>
									<Grid columns={{ initial: "1", sm: "2" }} gap="3">
										{group.items.map(renderFeatureCard)}
									</Grid>
								</Flex>
							))
						)}
					</Flex>
				</ScrollArea>
			</Dialog.Content>
		</Dialog.Root>
	);
}

export const WhatsNewDialog = KeyFeaturesDialog;
