export type SettingsTabId =
	| "common"
	| "account"
	| "editor"
	| "files"
	| "audio"
	| "keybinding"
	| "appearance"
	| "ai"
	| "discord"
	| "dev"
	| "about";

export interface SettingSearchItem {
	id: string;
	title: string;
	description?: string;
	tab: SettingsTabId;
	tabName: string;
	section: string;
	sectionId?: string;
	keywords: string[];
	aliases?: string[];
	desktopOnly?: boolean;
	advancedAppearance?: boolean;
}

export const SETTINGS_SEARCH_ITEMS: SettingSearchItem[] = [
	// General (common)
	{
		id: "general-language",
		title: "Interface Language",
		description:
			"Select the display language for the interface (English, 中文, etc.)",
		tab: "common",
		tabName: "General",
		section: "Interface & Workspace",
		sectionId: "general-interface",
		keywords: [
			"language",
			"locale",
			"translation",
			"chinese",
			"english",
			"i18n",
		],
		aliases: ["lang", "zh", "en", "ja"],
	},
	{
		id: "general-scale",
		title: "Interface Scale",
		description: "Adjust text, icon, and UI zoom scaling factor (50%–200%)",
		tab: "common",
		tabName: "General",
		section: "Interface & Workspace",
		sectionId: "general-interface",
		keywords: [
			"scale",
			"zoom",
			"size",
			"dpi",
			"magnification",
			"ui scale",
			"percent",
		],
		aliases: ["zoom in", "zoom out", "compact ui"],
	},
	{
		id: "general-layout",
		title: "Editor Workflow Mode",
		description:
			"Switch between Simple Mode and Advanced Mode for lyric editing & timing",
		tab: "common",
		tabName: "General",
		section: "Interface & Workspace",
		sectionId: "general-interface",
		keywords: ["layout", "workflow", "simple mode", "advanced mode", "mode"],
	},
	{
		id: "general-checklist",
		title: "Checklist: Mark as Uploaded to Database",
		description:
			"Show a toggle button on checklist items to track AMLL database uploads",
		tab: "common",
		tabName: "General",
		section: "TTML Checklist",
		sectionId: "general-checklist",
		keywords: [
			"checklist",
			"database",
			"uploaded",
			"track",
			"status",
			"amll db",
			"mark as uploaded",
		],
	},
	{
		id: "general-checklist-play-stats",
		title: "Checklist: Spotify Play Stats",
		description:
			"Display each track's Spotify lifetime play count on its checklist card",
		tab: "common",
		tabName: "General",
		section: "TTML Checklist",
		sectionId: "general-checklist",
		keywords: [
			"checklist",
			"spotify",
			"play stats",
			"playcount",
			"plays",
			"streams",
			"stats",
		],
	},
	{
		id: "general-checklist-word-count",
		title: "Checklist: Word & Line Count",
		description:
			"Display lyric line and word count on checklist cards (Cloud, Genius, active project)",
		tab: "common",
		tabName: "General",
		section: "TTML Checklist",
		sectionId: "general-checklist",
		keywords: [
			"checklist",
			"word count",
			"line count",
			"words",
			"lines",
			"genius",
			"lrclib",
			"stats",
		],
	},

	// Editor & Sync (editor)
	{
		id: "editor-word-wrap",
		title: "Wrap Long Lyric Lines",
		description:
			"Wrap long lyric lines inside the editor instead of scrolling horizontally",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Editing & Display",
		sectionId: "editor-display",
		keywords: [
			"wrap",
			"word wrap",
			"line wrap",
			"overflow",
			"editor lines",
			"horizontal",
		],
	},
	{
		id: "editor-compact-bg",
		title: "Compact Background Vocals (Sync Mode)",
		description:
			"Compress vertical space for background vocal lines during synchronization",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Editing & Display",
		sectionId: "editor-display",
		keywords: ["compact", "background", "bg", "vocal", "secondary", "collapse"],
	},
	{
		id: "editor-consecutive-bg",
		title: "Consecutive & Standalone Background Vocals",
		description:
			"Export consecutive background vocals together and keep standalone background lines",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Editing & Display",
		sectionId: "editor-display",
		keywords: [
			"consecutive",
			"background lines",
			"bg lines",
			"adjacent",
			"standalone",
			"spicy lyrics",
		],
	},
	{
		id: "editor-auto-split-trailing-space",
		title: "Split Trailing Space on Input",
		description:
			"Automatically split a trailing space into a dedicated space capsule while editing words",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Editing & Display",
		sectionId: "editor-display",
		keywords: [
			"split",
			"space",
			"trailing space",
			"capsule",
			"word edit",
			"typing",
			"input",
		],
	},
	{
		id: "editor-genius-header",
		title: "Genius Header Categorization",
		description:
			"Detect, categorize, navigate, and edit section headers like [Chorus] and [Verse]",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Editing & Display",
		sectionId: "editor-display",
		keywords: [
			"genius",
			"header",
			"verse",
			"chorus",
			"bridge",
			"section",
			"categorization",
		],
	},
	{
		id: "editor-show-review-empty",
		title: "Show 'Review TTML' Button on Empty Screen",
		description:
			"Display the Review TTML shortcut button on the empty screen when no lyrics are loaded",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Editing & Display",
		sectionId: "editor-display",
		keywords: [
			"review",
			"ttml review",
			"empty",
			"no lyrics",
			"review button",
			"landing",
			"empty state",
		],
	},
	{
		id: "editor-sync-judge",
		title: "Sync Timestamp Judgment Mode",
		description:
			"Choose whether word timing uses First Key Down, Last Key Up, or Average time",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Syncing Mechanics",
		sectionId: "editor-syncing",
		keywords: [
			"judge",
			"sync judge",
			"first key down",
			"last key up",
			"average",
			"timing rule",
		],
	},
	{
		id: "editor-sync-offset",
		title: "Global Sync Time Offset (ms)",
		description:
			"Adjust all sync timestamps in milliseconds to compensate for input/audio delay",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Syncing Mechanics",
		sectionId: "editor-syncing",
		keywords: [
			"offset",
			"delay",
			"input offset",
			"ms",
			"compensation",
			"timing",
			"sync offset",
		],
	},
	{
		id: "editor-commit-offset",
		title: "Commit Input Offset (ms)",
		description:
			"Specific millisecond offset applied when committing a synced timestamp",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Syncing Mechanics",
		sectionId: "editor-syncing",
		keywords: ["commit offset", "timestamp", "offset", "delay", "finalize"],
	},
	{
		id: "editor-smart-first-word",
		title: "Smart First Word",
		description:
			"Pressing Start on the first syllable of a line records start time without ending it",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Syncing Mechanics",
		sectionId: "editor-syncing",
		keywords: ["smart", "first word", "start time", "lead-in", "syllable"],
	},
	{
		id: "editor-smart-word-anywhere",
		title: "Smart Word (Any Word)",
		description:
			"Pressing Next (G) on an unstarted word acts as Start (F) instead of ending immediately",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Syncing Mechanics",
		sectionId: "editor-syncing",
		keywords: [
			"smart",
			"smart word",
			"any word",
			"g key",
			"f key",
			"start time",
			"sync next",
		],
	},
	{
		id: "editor-smart-last-word",
		title: "Smart Last Word",
		description:
			"Pressing End on the last syllable of a line ends it without starting the next line",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Syncing Mechanics",
		sectionId: "editor-syncing",
		keywords: ["smart", "last word", "duration", "end time", "terminal"],
	},
	{
		id: "editor-split-occupied-word",
		title: "Split Word at Playhead on Sync",
		description:
			"Pressing Sync Next (G) inside a timed word sets its end time to the playhead and starts the next word",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Syncing Mechanics",
		sectionId: "editor-syncing",
		keywords: [
			"split",
			"playhead",
			"occupied",
			"sync next",
			"g key",
			"timing error",
		],
	},
	{
		id: "editor-auto-segment",
		title: "Auto-Segment Single-Word Lines on Timing",
		description:
			"Automatically split single-box lines into words or syllables when timing",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Syncing Mechanics",
		sectionId: "editor-syncing",
		keywords: [
			"auto-segment",
			"segmentation",
			"split",
			"syllables",
			"words",
			"single-word",
		],
	},
	{
		id: "editor-never-split-words",
		title: "Words to Never Split",
		description:
			"Protected word list that will never be automatically split into syllables or segments",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Syncing Mechanics",
		sectionId: "editor-syncing",
		keywords: [
			"never split",
			"ignore list",
			"syllable",
			"hyphenation",
			"segmentation",
			"protect",
		],
	},
	{
		id: "editor-unsynced-highlight",
		title: "Highlight Unsynced Words in Red",
		description: "Tint unsynchronized words red in the editor and timing views",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Visual Cues & Navigation",
		sectionId: "editor-cues",
		keywords: ["unsynced", "highlight", "red", "missing time", "indicator"],
	},
	{
		id: "editor-upcoming-highlight",
		title: "Upcoming Word Pre-Highlight",
		description:
			"Fade in a cue color shortly before a word plays in Sync mode, with threshold and color",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Visual Cues & Navigation",
		sectionId: "editor-cues",
		keywords: [
			"upcoming",
			"pre-highlight",
			"highlight",
			"glow",
			"cue",
			"threshold",
			"color",
		],
	},
	{
		id: "editor-auto-scroll",
		title: "Always Keep Playing Word in View",
		description:
			"Automatically scroll the lyric editor during playback to follow the active word",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Visual Cues & Navigation",
		sectionId: "editor-cues",
		keywords: [
			"auto-scroll",
			"follow",
			"scroll",
			"view",
			"playhead",
			"follow word",
		],
	},
	{
		id: "editor-click-word-seek",
		title: "Click Synced Word to Jump",
		description:
			"In Time mode, clicking a synced word jumps playback and the spectrogram to that word",
		tab: "editor",
		tabName: "Editor & Sync",
		section: "Visual Cues & Navigation",
		sectionId: "editor-cues",
		keywords: [
			"click",
			"seek",
			"jump",
			"synced word",
			"time mode",
			"scrub",
			"playback",
		],
	},

	// Keybindings (keybinding)
	{
		id: "keybinding-trigger",
		title: "Keybinding Trigger Timing",
		description:
			"Choose whether shortcuts trigger immediately on Key Down or on Key Up",
		tab: "keybinding",
		tabName: "Keybindings",
		section: "Input Timing",
		sectionId: "keybinding-input",
		keywords: [
			"trigger",
			"keydown",
			"keyup",
			"shortcut",
			"keybinding",
			"press",
			"timing",
		],
	},
	{
		id: "keybindings-shortcuts",
		title: "Keyboard Shortcuts & Visual Map",
		description:
			"Inspect and customize hotkeys for playback, timing input, split, merge, and editing",
		tab: "keybinding",
		tabName: "Keybindings",
		section: "Keyboard Map & Shortcuts",
		sectionId: "keybinding-map",
		keywords: [
			"keybindings",
			"shortcuts",
			"hotkeys",
			"keyboard",
			"bindings",
			"space",
			"play",
			"seek",
			"double press",
		],
	},

	// Audio (audio)
	{
		id: "audio-volume",
		title: "Music Volume",
		description: "Master playback loudness for audio preview and syncing",
		tab: "audio",
		tabName: "Audio",
		section: "Playback & Calibration",
		sectionId: "audio-playback",
		keywords: [
			"volume",
			"sound",
			"loudness",
			"level",
			"audio",
			"gain",
			"music",
		],
	},
	{
		id: "audio-playback-rate",
		title: "Playback Speed",
		description: "Adjust audio playback rate multiplier (0.10x to 2.00x)",
		tab: "audio",
		tabName: "Audio",
		section: "Playback & Calibration",
		sectionId: "audio-playback",
		keywords: ["playback rate", "speed", "tempo", "pitch", "slow down", "fast"],
	},
	{
		id: "audio-latency",
		title: "Audio Latency Calibration Test",
		description:
			"Calibrate keyboard input delay and timing offset with real-time audio beeps",
		tab: "audio",
		tabName: "Audio",
		section: "Playback & Calibration",
		sectionId: "audio-playback",
		keywords: [
			"latency",
			"calibrate",
			"delay",
			"offset",
			"timing",
			"test",
			"beep",
			"bpm",
		],
	},
	{
		id: "audio-mp3-conversion",
		title: "MP3 to FLAC Conversion",
		description:
			"Convert imported MP3 files to FLAC (Ask, Auto, or Off) for tighter seek accuracy",
		tab: "audio",
		tabName: "Audio",
		section: "Audio Processing",
		sectionId: "audio-equalizer",
		keywords: [
			"mp3",
			"flac",
			"convert",
			"conversion",
			"import audio",
			"transcode",
			"ffmpeg",
		],
	},
	{
		id: "audio-equalizer",
		title: "10-Band Graphic Equalizer",
		description:
			"Adjust gains from 32Hz to 16kHz with built-in and custom saved presets",
		tab: "audio",
		tabName: "Audio",
		section: "Equalizer",
		sectionId: "audio-equalizer",
		keywords: [
			"equalizer",
			"eq",
			"bass",
			"treble",
			"bands",
			"frequencies",
			"presets",
			"audio filter",
		],
	},
	{
		id: "audio-spectrogram",
		title: "Full-Width Spectrogram & Timeline",
		description:
			"Span the spectrogram across the full window width below the editor and preview",
		tab: "audio",
		tabName: "Audio",
		section: "Spectrogram Visualizer",
		sectionId: "audio-spectrogram",
		keywords: ["spectrogram", "full width", "timeline", "layout", "visualizer"],
	},
	{
		id: "audio-spectrogram-sync-line",
		title: "Only Show Active Sync Line on Spectrogram",
		description:
			"Hide non-active lines on the spectrogram overlay while syncing",
		tab: "audio",
		tabName: "Audio",
		section: "Spectrogram Visualizer",
		sectionId: "audio-spectrogram",
		keywords: ["spectrogram", "active line", "sync line", "overlay", "hide"],
	},
	{
		id: "audio-spectrogram-split-bg",
		title: "Split Background and Main Vocals",
		description:
			"Render main vocals on top and background vocals in the lower half of the spectrogram",
		tab: "audio",
		tabName: "Audio",
		section: "Spectrogram Visualizer",
		sectionId: "audio-spectrogram",
		keywords: ["spectrogram", "split", "background vocals", "main vocals"],
	},
	{
		id: "audio-spectrogram-tracking",
		title: "Spectrogram Playhead Tracking",
		description:
			"Choose Off, Snap, or Follow mode for spectrogram auto-scrolling during playback",
		tab: "audio",
		tabName: "Audio",
		section: "Spectrogram Visualizer",
		sectionId: "audio-spectrogram",
		keywords: [
			"spectrogram",
			"playhead",
			"tracking",
			"follow",
			"snap",
			"scroll",
		],
	},
	{
		id: "audio-spectrogram-fft",
		title: "Spectrogram FFT Resolution",
		description:
			"Configure FFT size (512 to 4096) balancing speed and frequency detail",
		tab: "audio",
		tabName: "Audio",
		section: "Spectrogram Visualizer",
		sectionId: "audio-spectrogram",
		keywords: [
			"spectrogram",
			"fft",
			"resolution",
			"frequency",
			"512",
			"1024",
			"2048",
			"4096",
		],
	},
	{
		id: "audio-spectrogram-height",
		title: "Spectrogram Display Height",
		description: "Adjust spectrogram height in pixels (100px–800px)",
		tab: "audio",
		tabName: "Audio",
		section: "Spectrogram Visualizer",
		sectionId: "audio-spectrogram",
		keywords: ["spectrogram", "height", "size", "pixels"],
	},
	{
		id: "audio-spectrogram-palette",
		title: "Spectrogram Color Palette & Custom Gradient",
		description:
			"Pick predefined colormaps or design custom frequency color stops",
		tab: "audio",
		tabName: "Audio",
		section: "Spectrogram Visualizer",
		sectionId: "audio-spectrogram",
		keywords: [
			"spectrogram",
			"palette",
			"colormap",
			"color stops",
			"gradient",
			"colors",
		],
	},

	// Files & Storage (files)
	{
		id: "files-apostrophe",
		title: "Normalize Apostrophes",
		description: "Convert curly apostrophes (’, ‘) during import and export",
		tab: "files",
		tabName: "Files & Storage",
		section: "Import & Export",
		sectionId: "files-import",
		keywords: [
			"apostrophe",
			"curly",
			"quotes",
			"normalize",
			"import",
			"export",
			"straight quote",
		],
	},
	{
		id: "files-cyrillic-es",
		title: "Fix Isolated Cyrillic Е/е in Latin Words",
		description:
			"Replace lookalike Cyrillic Е/е homoglyphs inside Latin words during import and export",
		tab: "files",
		tabName: "Files & Storage",
		section: "Import & Export",
		sectionId: "files-import",
		keywords: [
			"cyrillic",
			"homoglyph",
			"es",
			"normalize",
			"character",
			"lookalike",
		],
	},
	{
		id: "files-spotmatch-save",
		title: "Open SpotMatch After Saving",
		description:
			"Automatically open the SpotMatch track finder after saving a TTML file",
		tab: "files",
		tabName: "Files & Storage",
		section: "Import & Export",
		sectionId: "files-import",
		keywords: [
			"spotmatch",
			"spot match",
			"spotify",
			"match",
			"save",
			"ctrl+s",
			"cmd+s",
		],
	},
	{
		id: "files-autosave",
		title: "Auto Save & Snapshot History",
		description:
			"Enable periodic autosaving, customize interval in minutes, and limit snapshot history",
		tab: "files",
		tabName: "Files & Storage",
		section: "Auto Save",
		sectionId: "files-autosave",
		keywords: [
			"autosave",
			"auto save",
			"interval",
			"save",
			"recovery",
			"snapshots",
			"history",
		],
	},
	{
		id: "files-cloud-audio",
		title: "Load Audio When Opening Cloud Saves",
		description:
			"Automatically load attached or matching local audio when opening cloud projects",
		tab: "files",
		tabName: "Files & Storage",
		section: "Cloud & Media Downloads",
		sectionId: "files-media",
		keywords: [
			"cloud audio",
			"auto-load",
			"cloud saves",
			"storage",
			"media load",
		],
	},
	{
		id: "files-download-audio",
		title: "Download Audio When Importing Lyrics",
		description:
			"Auto-fetch matching audio via Deezer, Kuwo, JOOX, QQ, or yt-dlp, plus save folder",
		tab: "files",
		tabName: "Files & Storage",
		section: "Cloud & Media Downloads",
		sectionId: "files-media",
		keywords: [
			"download audio",
			"import",
			"fetch audio",
			"deezer",
			"yt-dlp",
			"folder",
			"downloader",
		],
	},
	{
		id: "files-backup",
		title: "Export & Restore Full Backup",
		description:
			"Back up and restore settings, keybindings, backgrounds, projects, and plugins",
		tab: "files",
		tabName: "Files & Storage",
		section: "Backup & Restore",
		sectionId: "files-backup",
		keywords: [
			"backup",
			"export",
			"restore",
			"import backup",
			"portable",
			"json",
		],
	},

	// Account & Cloud (account)
	{
		id: "account-cloud",
		title: "Cloud Account, Profile & Library",
		description:
			"Sign in, edit avatar and display name, and open your cloud TTML library",
		tab: "account",
		tabName: "Account & Cloud",
		section: "Profile & Library",
		sectionId: "account-profile",
		keywords: [
			"account",
			"login",
			"profile",
			"user",
			"cloud",
			"auth",
			"avatar",
			"sign in",
		],
	},
	{
		id: "account-stats",
		title: "Lyric Sync Statistics",
		description:
			"View saved TTML songs, total synced lines/words, active duration, and online leaderboard",
		tab: "account",
		tabName: "Account & Cloud",
		section: "Statistics",
		sectionId: "account-stats",
		keywords: [
			"stats",
			"statistics",
			"contribution",
			"profile",
			"lyrics count",
			"leaderboard",
		],
	},

	// Appearance (appearance)
	{
		id: "appearance-themes",
		title: "Built-in & Custom Theme Presets",
		description:
			"Switch presets (Apple, Clear, Sunset, Nord, Dracula, Cyberpunk) or save custom themes",
		tab: "appearance",
		tabName: "Appearance",
		section: "Themes & Presets",
		sectionId: "appearance-presets",
		keywords: [
			"theme",
			"preset",
			"builtin",
			"apple",
			"clear",
			"sunset",
			"nord",
			"dracula",
			"cyberpunk",
			"catppuccin",
		],
	},
	{
		id: "appearance-winter-effect",
		title: "Winter Effect",
		description:
			"Add falling snow, frosted ice edges, and icy lyric glow in Spicy Lyrics preview",
		tab: "appearance",
		tabName: "Appearance",
		section: "Themes & Presets",
		sectionId: "appearance-presets",
		keywords: [
			"winter",
			"winter effect",
			"snow",
			"ice",
			"frost",
			"christmas",
			"icy",
			"spicy lyrics",
		],
	},
	{
		id: "appearance-bass-flash",
		title: "Bass Flash",
		description:
			"Pulse preview background brightness in sync with bass hits during playback",
		tab: "appearance",
		tabName: "Appearance",
		section: "Themes & Presets",
		sectionId: "appearance-presets",
		keywords: [
			"bass",
			"flash",
			"beat",
			"pulse",
			"reactive",
			"preview",
			"kick",
			"visualizer",
		],
	},
	{
		id: "appearance-theme-mode",
		title: "Theme Mode (Auto / Light / Dark)",
		description:
			"Choose Light, Dark, or Auto system theme plus workspace surface tint",
		tab: "appearance",
		tabName: "Appearance",
		section: "Theme & Accent",
		sectionId: "appearance-theme",
		keywords: [
			"dark mode",
			"light mode",
			"theme mode",
			"auto",
			"system theme",
			"legacy dark",
		],
	},
	{
		id: "appearance-accent",
		title: "Accent Color & Custom Tint",
		description: "Select a built-in accent palette or custom HEX accent color",
		tab: "appearance",
		tabName: "Appearance",
		section: "Theme & Accent",
		sectionId: "appearance-theme",
		keywords: [
			"accent",
			"accent color",
			"tint",
			"custom color",
			"palette",
			"primary color",
		],
	},
	{
		id: "appearance-lyric-highlights",
		title: "Lyric Preview & Sync Highlight Toggles",
		description:
			"Configure Highlight Active Word, Sync Glow Animation, Highlight Timing Errors, and Instant Fadeout",
		tab: "appearance",
		tabName: "Appearance",
		section: "Theme & Accent",
		sectionId: "appearance-theme",
		keywords: [
			"active word",
			"glow",
			"timing errors",
			"fadeout",
			"instant fade",
			"lyric preview",
		],
	},
	{
		id: "appearance-glassmorphism",
		title: "Glassmorphism & Blur Intensity",
		description:
			"Adjust backdrop blur radius (0px–64px) for glassmorphic surfaces",
		tab: "appearance",
		tabName: "Appearance",
		section: "Glass & Background",
		sectionId: "appearance-glass",
		keywords: [
			"glass",
			"glassmorphism",
			"blur",
			"backdrop blur",
			"transparency",
			"frosted",
		],
	},
	{
		id: "appearance-background",
		title: "Background Wallpaper & Gradients",
		description:
			"Set None, Custom Image wallpaper, or linear/radial/conic gradients",
		tab: "appearance",
		tabName: "Appearance",
		section: "Glass & Background",
		sectionId: "appearance-background",
		keywords: [
			"background",
			"wallpaper",
			"gradient",
			"image",
			"backdrop",
			"acrylic",
		],
	},
	{
		id: "appearance-fonts",
		title: "Fonts & Typography",
		description:
			"Customize fonts for Application UI, Lyric Editor, and Lyrics Preview",
		tab: "appearance",
		tabName: "Appearance",
		section: "Fonts & Typography",
		sectionId: "appearance-fonts",
		keywords: [
			"font",
			"typography",
			"family",
			"text font",
			"editor font",
			"sans",
			"monospace",
		],
	},
	{
		id: "appearance-reset",
		title: "Reset Theme to Defaults",
		description:
			"Restore colors, backgrounds, gradients, and appearance overrides to default",
		tab: "appearance",
		tabName: "Appearance",
		section: "Reset",
		sectionId: "appearance-reset",
		keywords: ["reset theme", "default theme", "restore defaults"],
	},
	{
		id: "appearance-custom-colors",
		title: "Advanced Workspace & Component Colors",
		description:
			"Customize colors for Titlebar, Sidebar, Editor canvas, Waveform, and Audio Bar",
		tab: "appearance",
		tabName: "Appearance",
		section: "Advanced Appearance",
		sectionId: "appearance-advanced-workspace",
		advancedAppearance: true,
		keywords: [
			"custom colors",
			"titlebar bg",
			"sidebar bg",
			"editor bg",
			"waveform color",
			"selection color",
			"advanced",
		],
	},
	{
		id: "appearance-editor-chips",
		title: "Word Chip Radius, Spacing & Legacy Labels",
		description:
			"Adjust word capsule border radius, gap, padding, and legacy space labels",
		tab: "appearance",
		tabName: "Appearance",
		section: "Advanced Appearance",
		sectionId: "appearance-advanced-editor",
		advancedAppearance: true,
		keywords: [
			"chip",
			"capsule",
			"border radius",
			"padding",
			"gap",
			"legacy space labels",
			"advanced",
		],
	},
	{
		id: "appearance-global-tokens",
		title: "Global Design Tokens (Radius, Borders, Shadows)",
		description:
			"Fine-tune global border radius, border width, shadow intensity, and dialog blur",
		tab: "appearance",
		tabName: "Appearance",
		section: "Advanced Appearance",
		sectionId: "appearance-advanced-global",
		advancedAppearance: true,
		keywords: [
			"global",
			"radius",
			"border",
			"shadow",
			"scrollbar",
			"dialog",
			"backdrop",
			"advanced",
		],
	},
	{
		id: "appearance-layout",
		title: "Application Layout & Toolbar Orientation",
		description:
			"Reorder Titlebar, Toolbar Ribbon, Editor, Audio Bar, or dock Ribbon Top/Bottom/Left/Right",
		tab: "appearance",
		tabName: "Appearance",
		section: "Advanced Appearance",
		sectionId: "appearance-advanced-layout",
		advancedAppearance: true,
		keywords: [
			"application layout",
			"order",
			"ribbon position",
			"toolbar orientation",
			"dock",
			"sidebar",
			"advanced",
		],
	},

	// AI (ai)
	{
		id: "ai-checker-enabled",
		title: "Enable AI Checker Sidebar",
		description:
			"Enable the manual AI lyric proofreader in Review Mode for spelling and syllable checks",
		tab: "ai",
		tabName: "AI Checker",
		section: "AI Checker",
		sectionId: "ai-general",
		keywords: [
			"ai",
			"assistant",
			"checker",
			"proofread",
			"review mode",
			"spelling",
			"sidebar",
		],
	},
	{
		id: "ai-provider",
		title: "AI Provider Preset, Base URL & Model",
		description:
			"Configure OpenAI, Gemini, OpenRouter, Groq, DeepSeek, local Ollama, or custom endpoint",
		tab: "ai",
		tabName: "AI Checker",
		section: "Provider & Endpoint",
		sectionId: "ai-provider",
		keywords: [
			"ai",
			"openai",
			"gemini",
			"openrouter",
			"groq",
			"deepseek",
			"ollama",
			"model",
			"base url",
			"endpoint",
		],
	},
	{
		id: "ai-api-key",
		title: "AI API Key & Local Storage",
		description:
			"Enter your API key and choose whether to persist it locally on this device",
		tab: "ai",
		tabName: "AI Checker",
		section: "Authentication",
		sectionId: "ai-key",
		keywords: [
			"ai",
			"api key",
			"token",
			"secret",
			"store key",
			"local storage",
		],
	},

	// Discord (discord)
	{
		id: "discord-rpc",
		title: "Discord Rich Presence",
		description:
			"Customize activity status, mode templates, privacy presets, album art, and idle timeout",
		tab: "discord",
		tabName: "Discord RPC",
		section: "Rich Presence",
		sectionId: "discord-rpc",
		desktopOnly: true,
		keywords: [
			"discord",
			"rpc",
			"rich presence",
			"status",
			"activity",
			"album art",
			"template",
			"privacy",
		],
	},

	// Developer (dev)
	{
		id: "dev-fps",
		title: "Show FPS Counter in Preview",
		description:
			"Display real-time frame rate metrics overlay during lyrics preview",
		tab: "dev",
		tabName: "Developer",
		section: "Performance",
		sectionId: "dev-performance",
		keywords: [
			"fps",
			"frame rate",
			"performance",
			"preview",
			"counter",
			"developer",
			"debug",
		],
	},
	{
		id: "dev-wasm-plugins",
		title: "Community Plugin System (WASM)",
		description:
			"Upload and manage WebAssembly plugins extending import/export formats",
		tab: "dev",
		tabName: "Developer",
		section: "Plugins",
		sectionId: "dev-plugins",
		keywords: [
			"wasm",
			"plugin",
			"plugins",
			"webassembly",
			"extension",
			"developer",
		],
	},

	// About (about)
	{
		id: "about-update",
		title: "Software Update & Build Info",
		description:
			"Check for desktop updates, inspect build commit/time, or refresh PWA cache",
		tab: "about",
		tabName: "About",
		section: "Updates & Build",
		sectionId: "about-update",
		keywords: [
			"update",
			"version",
			"check update",
			"build",
			"git commit",
			"cache",
			"pwa",
		],
	},
	{
		id: "about-info",
		title: "About, Links & Open Source Licenses",
		description:
			"Repository links, changelog, community credits, and third-party notices",
		tab: "about",
		tabName: "About",
		section: "Information",
		sectionId: "about-info",
		keywords: [
			"about",
			"github",
			"wiki",
			"changelog",
			"license",
			"contributors",
			"credits",
		],
	},
];

function scoreSearchItem(item: SettingSearchItem, terms: string[]): number {
	const title = item.title.toLowerCase();
	const section = item.section.toLowerCase();
	const tabName = item.tabName.toLowerCase();
	const desc = (item.description ?? "").toLowerCase();
	const keywords = item.keywords.join(" ").toLowerCase();
	const aliases = (item.aliases ?? []).join(" ").toLowerCase();
	const fullText = `${title} ${section} ${tabName} ${keywords} ${aliases} ${desc}`;

	if (!terms.every((term) => fullText.includes(term))) {
		return -1;
	}

	let score = 0;
	const fullQuery = terms.join(" ");

	if (title === fullQuery) score += 120;
	else if (title.startsWith(fullQuery)) score += 80;
	else if (title.includes(fullQuery)) score += 50;

	for (const term of terms) {
		if (title.includes(term)) score += 25;
		if (aliases.includes(term)) score += 20;
		if (keywords.includes(term)) score += 15;
		if (section.includes(term) || tabName.includes(term)) score += 10;
		if (desc.includes(term)) score += 5;
	}

	return score;
}

export function filterSettings(
	query: string,
	options?: { includeDesktopOnly?: boolean },
): SettingSearchItem[] {
	const clean = query.trim().toLowerCase();
	if (!clean) return [];

	const terms = clean.split(/\s+/).filter(Boolean);
	const includeDesktopOnly = options?.includeDesktopOnly ?? true;

	const scored: Array<{ item: SettingSearchItem; score: number }> = [];
	for (const item of SETTINGS_SEARCH_ITEMS) {
		if (!includeDesktopOnly && item.desktopOnly) continue;
		const score = scoreSearchItem(item, terms);
		if (score >= 0) {
			scored.push({ item, score });
		}
	}

	scored.sort((a, b) => b.score - a.score);
	return scored.map((entry) => entry.item);
}
