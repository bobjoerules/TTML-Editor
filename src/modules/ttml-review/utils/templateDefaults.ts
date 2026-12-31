import type {
	ReviewFlagCategory,
	ReviewPreset,
	TimingWhen,
	TimingWhere,
} from "../types";

export const BUILTIN_CATEGORIES: ReviewFlagCategory[] = [
	"Timing",
	"Suggest syllable split",
	"Spelling",
	"Missing word",
	"Line break",
	"Background vocals",
	"Missing background vocal",
	"Punctuation",
	"Other",
];

export const WRITER_CATEGORIES: ReviewFlagCategory[] = [
	"Incorrect writer",
	"Suggest spelling change",
	"Spelling",
	"Missing writer",
	"Extra writer",
	"Writer formatting",
	"Other",
];

export type QuickPresetGroup = "Timing" | "Splits" | "Words" | "Vocals";

export interface BuiltinQuickPreset {
	id: string;
	group: QuickPresetGroup;
	label: string;
	category: ReviewFlagCategory;
	where?: TimingWhere;
	when?: TimingWhen;
	note: string;
}

export const QUICK_PRESET_GROUPS: QuickPresetGroup[] = [
	"Timing",
	"Splits",
	"Words",
	"Vocals",
];

export const BUILTIN_QUICK_PRESETS: BuiltinQuickPreset[] = [
	// Timing
	{
		id: "redo-line",
		group: "Timing",
		label: "Redo line",
		category: "Timing",
		where: "sync",
		when: "early",
		note: "Please redo the timing for this line.",
	},
	{
		id: "ends-far-too-late",
		group: "Timing",
		label: "Ends far too late",
		category: "Timing",
		where: "end",
		when: "late",
		note: "Ends far too late after the vocal stops, please trim the end time.",
	},
	{
		id: "held-longer-than-timed",
		group: "Timing",
		label: "Held longer than timed",
		category: "Timing",
		where: "end",
		when: "early",
		note: "This note/word is held longer than timed; extend the end time.",
	},
	{
		id: "gap-not-sung",
		group: "Timing",
		label: "Gap that isn't sung",
		category: "Timing",
		where: "sync",
		when: "late",
		note: "There is a gap here that isn't sung; split or adjust the timing around it.",
	},
	{
		id: "needs-pause-after",
		group: "Timing",
		label: "Needs a pause after it",
		category: "Timing",
		where: "end",
		when: "late",
		note: "Needs a brief pause after this word/line before the next one starts.",
	},
	{
		id: "overlaps-next-word",
		group: "Timing",
		label: "Overlaps the next word",
		category: "Timing",
		where: "end",
		when: "late",
		note: "End time overlaps the start of the next word.",
	},
	{
		id: "starts-on-s-sound",
		group: "Timing",
		label: "Starts on the S sound",
		category: "Timing",
		where: "start",
		when: "early",
		note: "Starts early on the leading 'S' / breath sound instead of the vowel.",
	},
	{
		id: "loose-timing",
		group: "Timing",
		label: "Loose timing",
		category: "Timing",
		where: "sync",
		when: "early",
		note: "Timing feels loose here; please tighten it to match the vocals.",
	},
	{
		id: "uneven-syllables",
		group: "Timing",
		label: "Uneven syllables",
		category: "Timing",
		where: "sync",
		when: "early",
		note: "Syllable durations feel uneven compared to how it's sung.",
	},
	{
		id: "line-stays-lit-too-long",
		group: "Timing",
		label: "Line stays lit too long",
		category: "Timing",
		where: "end",
		when: "late",
		note: "Line stays highlighted too long after the vocals finish.",
	},
	{
		id: "line-ends-before-last-word",
		group: "Timing",
		label: "Line ends before its last word",
		category: "Timing",
		where: "end",
		when: "early",
		note: "Line end time is earlier than its last word's end time.",
	},
	{
		id: "not-timed",
		group: "Timing",
		label: "Not timed",
		category: "Timing",
		where: "sync",
		when: "early",
		note: "Missing timing here; please sync this section.",
	},
	{
		id: "drifts-out-of-sync",
		group: "Timing",
		label: "Drifts out of sync",
		category: "Timing",
		where: "sync",
		when: "early",
		note: "Timing gradually drifts out of sync across this line/section.",
	},
	{
		id: "section-is-shifted",
		group: "Timing",
		label: "Section is shifted",
		category: "Timing",
		where: "sync",
		when: "early",
		note: "This whole section appears shifted early/late relative to the audio.",
	},
	// Splits
	{
		id: "bad-split",
		group: "Splits",
		label: "Bad split",
		category: "Suggest syllable split",
		note: "Incorrect syllable split here; please re-split to match the sung syllables.",
	},
	{
		id: "split-differently-elsewhere",
		group: "Splits",
		label: "Split differently elsewhere",
		category: "Suggest syllable split",
		note: "This word is split differently elsewhere in the song; keep it consistent.",
	},
	{
		id: "unnecessary-split",
		group: "Splits",
		label: "Unnecessary split",
		category: "Suggest syllable split",
		note: "Unnecessary syllable split here; merge into a single word/syllable.",
	},
	{
		id: "missing-split",
		group: "Splits",
		label: "Needs a split",
		category: "Suggest syllable split",
		note: "This word is sung as multiple syllables and should be split.",
	},
	// Words
	{
		id: "wrong-word",
		group: "Words",
		label: "Wrong word",
		category: "Spelling",
		note: "Wrong word transcribed here.",
	},
	{
		id: "not-sung",
		group: "Words",
		label: "Not sung",
		category: "Other",
		note: "This word/phrase is not actually sung here.",
	},
	{
		id: "line-isnt-sung",
		group: "Words",
		label: "Line isn't sung",
		category: "Other",
		note: "This line is not sung in the audio; remove it.",
	},
	{
		id: "rewrite-line",
		group: "Words",
		label: "Rewrite the line",
		category: "Spelling",
		note: "Please rewrite this line to match the actual lyrics.",
	},
	{
		id: "double-check-this",
		group: "Words",
		label: "Double-check this",
		category: "Other",
		note: "Please double-check the lyrics here.",
	},
	{
		id: "double-check-genius",
		group: "Words",
		label: "Double-check with Genius",
		category: "Other",
		note: "Please double-check this line against Genius lyrics.",
	},
	{
		id: "wrong-capitalization",
		group: "Words",
		label: "Wrong capitalization",
		category: "Spelling",
		note: "Fix capitalization here.",
	},
	{
		id: "extra-word",
		group: "Words",
		label: "Extra word",
		category: "Other",
		note: "Extra word here that isn't in the vocals.",
	},
	// Vocals
	{
		id: "missing-bg",
		group: "Vocals",
		label: "Missing BG",
		category: "Missing background vocal",
		note: "Missing background vocal (x-bg) here.",
	},
	{
		id: "should-be-bg",
		group: "Vocals",
		label: "Should be BG",
		category: "Background vocals",
		note: "Should be marked as a background vocal (x-bg).",
	},
	{
		id: "wrong-duet-agent",
		group: "Vocals",
		label: "Wrong vocalist/agent",
		category: "Other",
		note: "Assigned to the wrong vocalist/agent (e.g. v1 vs v2).",
	},
	{
		id: "wrong-ad-lib",
		group: "Vocals",
		label: "Wrong ad-lib",
		category: "Background vocals",
		note: "Check the transcription/timing of this ad-lib.",
	},
	{
		id: "bg-missing-parens",
		group: "Vocals",
		label: "BG missing parentheses",
		category: "Punctuation",
		note: "Background vocal should be wrapped in parentheses.",
	},
];

export const TIMING_WHERE_LABELS: Record<TimingWhere, string> = {
	sync: "Whole sync",
	start: "Start",
	end: "End",
};

export const TIMING_WHEN_LABELS: Record<TimingWhen, string> = {
	early: "Too early",
	late: "Too late",
};

export function getFlagLabel(flag: {
	tpl: ReviewFlagCategory;
	where?: TimingWhere;
	when?: TimingWhen;
}): string {
	if (flag.tpl === "Timing") {
		const whereMap: Record<TimingWhere, string> = {
			sync: "Sync",
			start: "Starts",
			end: "Ends",
		};
		const where = flag.where ? whereMap[flag.where] : "Sync";
		const when = flag.when || "early";
		return `${where} too ${when}`;
	}
	return flag.tpl || "Flag";
}

export function getDefaultFlagNote(
	tpl: ReviewFlagCategory,
	quotedText: string,
	where?: TimingWhere,
	when?: TimingWhen,
	presets: ReviewPreset[] = [],
	splitPreview?: string,
): string {
	if (tpl === "Timing") {
		const dir = when || "early";
		if (where === "sync" || !where) {
			return `The sync for this section is too ${dir} for the audio provided, please resync.`;
		}
		if (where === "start") {
			return `This section starts too ${dir} for the audio provided, please adjust its start time.`;
		}
		if (where === "end") {
			return `This section ends too ${dir} for the audio provided, please adjust its end time.`;
		}
	}

	if (tpl === "Suggest syllable split") {
		const currentSplit =
			splitPreview && splitPreview.includes("\\")
				? splitPreview
				: quotedText.trim();
		const joinedWord = currentSplit.replace(/\\/g, "");
		return `The word "${currentSplit}" should be split into "${joinedWord}" instead.`;
	}

	if (tpl === "Spelling") {
		return `Fix spelling on "${quotedText.trim()}" to "".`;
	}

	if (tpl === "Missing word") {
		const target = quotedText.trim();
		return target
			? `Missing word "" near "${target}".`
			: 'Missing word "".';
	}

	if (tpl === "Line break") {
		return "Adjust line break around this section.";
	}

	if (tpl === "Background vocals") {
		return "Should be marked as background vocal (x-bg).";
	}

	if (tpl === "Missing background vocal") {
		return "Missing background vocal (x-bg) here.";
	}

	if (tpl === "Punctuation") {
		return "Check punctuation / apostrophes.";
	}

	if (tpl === "Incorrect writer") {
		const target = quotedText.trim() || "this writer";
		return `Incorrect songwriter credit for "${target}".`;
	}

	if (tpl === "Suggest spelling change") {
		const target = quotedText.trim() || "this artist";
		return `Suggest spelling change for "${target}" to "".`;
	}

	if (tpl === "Missing writer") {
		const target = quotedText.trim() || "writer";
		return `Missing songwriter "${target}" from credits.`;
	}

	if (tpl === "Extra writer") {
		const target = quotedText.trim() || "this writer";
		return `Remove "${target}" from songwriter credits.`;
	}

	if (tpl === "Writer formatting") {
		const target = quotedText.trim() || "writer";
		return `Fix formatting or romanization for songwriter "${target}".`;
	}

	const matchedPreset = presets.find((p) => p.name === tpl);
	if (matchedPreset) {
		return matchedPreset.detail;
	}

	return "";
}
