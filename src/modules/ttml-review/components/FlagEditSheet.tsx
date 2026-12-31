import {
	Chat16Regular,
	Cut16Regular,
	Delete16Regular,
	Dismiss16Regular,
	DocumentText16Regular,
	Flag16Filled,
	Mic16Regular,
	PersonAdd16Regular,
	PersonDelete16Regular,
	Star16Regular,
	TextQuote16Regular,
	TextWrap16Regular,
	Timer16Regular,
} from "@fluentui/react-icons";
import {
	Box,
	Button,
	Dialog,
	Flex,
	Heading,
	IconButton,
	SegmentedControl,
	Text,
	TextArea,
	TextField,
} from "@radix-ui/themes";
import { useAtom } from "jotai";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { ttmlReviewPresetsAtom } from "../states";
import type {
	ReviewFlag,
	ReviewFlagCategory,
	ReviewPreset,
	ReviewWord,
	TimingWhen,
	TimingWhere,
} from "../types";
import {
	BUILTIN_CATEGORIES,
	BUILTIN_QUICK_PRESETS,
	type BuiltinQuickPreset,
	getDefaultFlagNote,
	getFlagLabel,
	QUICK_PRESET_GROUPS,
	type QuickPresetGroup,
	TIMING_WHEN_LABELS,
	TIMING_WHERE_LABELS,
	WRITER_CATEGORIES,
} from "../utils/templateDefaults";
import { getWordsSplitText, getWordsText } from "../utils/exportMarkdown";

interface FlagEditSheetProps {
	isOpen: boolean;
	onClose: () => void;
	onSave: (flag: ReviewFlag) => void;
	onDelete?: (flagId: number) => void;
	initialFlag?: Partial<ReviewFlag> | null;
	quotedText: string;
	lineIndex: number;
	startWordIndex: number;
	endWordIndex: number;
	lineWords?: ReviewWord[];
	targetType?: "line" | "writer";
	writerName?: string;
	availableWriters?: string[];
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
	Timing: <Timer16Regular />,
	"Suggest syllable split": <Cut16Regular />,
	Spelling: <DocumentText16Regular />,
	"Missing word": <TextQuote16Regular />,
	"Line break": <TextWrap16Regular />,
	"Background vocals": <Mic16Regular />,
	"Missing background vocal": <Mic16Regular />,
	Punctuation: <TextQuote16Regular />,
	"Incorrect writer": <Dismiss16Regular />,
	"Suggest spelling change": <DocumentText16Regular />,
	"Missing writer": <PersonAdd16Regular />,
	"Extra writer": <PersonDelete16Regular />,
	"Writer formatting": <TextQuote16Regular />,
	Other: <Chat16Regular />,
};

export const FlagEditSheet: React.FC<FlagEditSheetProps> = ({
	isOpen,
	onClose,
	onSave,
	onDelete,
	initialFlag,
	quotedText,
	lineIndex,
	startWordIndex,
	endWordIndex,
	lineWords,
	targetType = "line",
	writerName,
	availableWriters,
}) => {
	const { t } = useTranslation();
	const [presets, setPresets] = useAtom(ttmlReviewPresetsAtom);

	const isWriter =
		targetType === "writer" || initialFlag?.targetType === "writer";
	const [writerInput, setWriterInput] = useState(
		writerName || initialFlag?.writerName || quotedText || "",
	);
	const [rangeStart, setRangeStart] = useState(startWordIndex);
	const [rangeEnd, setRangeEnd] = useState(endWordIndex);
	const [tpl, setTpl] = useState<ReviewFlagCategory>(
		isWriter ? "Incorrect writer" : "Timing",
	);
	const [where, setWhere] = useState<TimingWhere>("sync");
	const [when, setWhen] = useState<TimingWhen>("early");
	const [notes, setNotes] = useState("");
	const [autoNote, setAutoNote] = useState("");
	const [isAddingPreset, setIsAddingPreset] = useState(false);
	const [newPresetName, setNewPresetName] = useState("");
	const [quickGroup, setQuickGroup] = useState<"All" | QuickPresetGroup>("Timing");

	const applyQuickPreset = (preset: BuiltinQuickPreset) => {
		setTpl(preset.category);
		if (preset.where) setWhere(preset.where);
		if (preset.when) setWhen(preset.when);
		setAutoNote(preset.note);
		setNotes(preset.note);
	};

	const currentSplitPreview = useMemo(() => {
		if (isWriter || !lineWords || lineWords.length === 0) return "";
		const s = Math.max(0, Math.min(rangeStart, lineWords.length - 1));
		const e = Math.max(s, Math.min(rangeEnd, lineWords.length - 1));
		return getWordsSplitText(lineWords.slice(s, e + 1));
	}, [isWriter, lineWords, rangeStart, rangeEnd]);

	const currentQuoted = useMemo(() => {
		if (isWriter) {
			return writerInput.trim() || quotedText || "Songwriter";
		}
		if (lineWords && lineWords.length > 0) {
			const s = Math.max(0, Math.min(rangeStart, lineWords.length - 1));
			const e = Math.max(s, Math.min(rangeEnd, lineWords.length - 1));
			return getWordsText(lineWords.slice(s, e + 1));
		}
		return quotedText;
	}, [isWriter, writerInput, lineWords, rangeStart, rangeEnd, quotedText]);

	useEffect(() => {
		if (isOpen) {
			setRangeStart(startWordIndex);
			setRangeEnd(endWordIndex);
			const initWriter =
				writerName ||
				initialFlag?.writerName ||
				(isWriter ? quotedText : "");
			setWriterInput(initWriter);

			const initialTpl =
				initialFlag?.tpl || (isWriter ? "Incorrect writer" : "Timing");
			const initialWhere = initialFlag?.where || "sync";
			const initialWhen = initialFlag?.when || "early";
			const initialNotes = initialFlag?.notes || "";

			setTpl(initialTpl);
			setWhere(initialWhere);
			setWhen(initialWhen);

			const currentText = isWriter
				? initWriter.trim() || "Songwriter"
				: currentQuoted;

			const defaultNote = getDefaultFlagNote(
				initialTpl,
				currentText,
				initialWhere,
				initialWhen,
				presets,
				currentSplitPreview,
			);
			setAutoNote(defaultNote);

			if (initialNotes) {
				setNotes(initialNotes);
			} else {
				setNotes(defaultNote);
			}

			setIsAddingPreset(false);
			setNewPresetName("");
		}
	}, [
		isOpen,
		initialFlag,
		startWordIndex,
		endWordIndex,
		writerName,
		isWriter,
		presets,
	]);

	// Update default note when selection range changes if note has not been custom edited
	useEffect(() => {
		if (!isOpen) return;
		const defaultNote = getDefaultFlagNote(
			tpl,
			currentQuoted,
			where,
			when,
			presets,
			currentSplitPreview,
		);
		setAutoNote(defaultNote);
		setNotes((prev) => {
			if (!prev.trim() || prev === autoNote) {
				return defaultNote;
			}
			return prev;
		});
	}, [isOpen, currentQuoted, currentSplitPreview, tpl, where, when, presets]);

	const handleCategoryClick = (category: ReviewFlagCategory) => {
		setTpl(category);
		const newDefault = getDefaultFlagNote(
			category,
			currentQuoted,
			where,
			when,
			presets,
			currentSplitPreview,
		);
		setAutoNote(newDefault);
		if (!notes.trim() || notes === autoNote) {
			setNotes(newDefault);
		}
	};

	const handleTimingChange = (newWhere: TimingWhere, newWhen: TimingWhen) => {
		setWhere(newWhere);
		setWhen(newWhen);
		const newDefault = getDefaultFlagNote(
			"Timing",
			currentQuoted,
			newWhere,
			newWhen,
			presets,
		);
		setAutoNote(newDefault);
		if (!notes.trim() || notes === autoNote) {
			setNotes(newDefault);
		}
	};

	const handleSave = () => {
		const flagId = initialFlag?.id || Date.now();
		const finalFlag: ReviewFlag = {
			id: flagId,
			targetType: isWriter ? "writer" : "line",
			lineIndex: isWriter ? -1 : lineIndex,
			startWordIndex: isWriter ? -1 : rangeStart,
			endWordIndex: isWriter ? -1 : rangeEnd,
			writerName: isWriter
				? writerInput.trim() || currentQuoted
				: undefined,
			tpl,
			where: !isWriter && tpl === "Timing" ? where : undefined,
			when: !isWriter && tpl === "Timing" ? when : undefined,
			notes: notes.trim(),
			autoNote,
			quotedText: currentQuoted.trim(),
		};
		onSave(finalFlag);
		onClose();
	};

	const handleSaveAsPreset = () => {
		const name = newPresetName.trim();
		if (!name) return;
		if (BUILTIN_CATEGORIES.includes(name)) {
			toast.error(t("ttmlReview.builtInName", "That name is built-in. Pick another."));
			return;
		}
		const newPreset: ReviewPreset = {
			name,
			detail: notes.trim(),
		};
		setPresets((prev) => [...prev.filter((p) => p.name !== name), newPreset]);
		setIsAddingPreset(false);
		setNewPresetName("");
		toast.success(t("ttmlReview.presetSaved", `Preset "${name}" saved!`));
	};

	const handleDeletePreset = (presetName: string, e: React.MouseEvent) => {
		e.stopPropagation();
		setPresets((prev) => prev.filter((p) => p.name !== presetName));
		if (tpl === presetName) {
			handleCategoryClick("Timing");
		}
	};

	return (
		<Dialog.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
			<Dialog.Content
				style={{
					width: "min(760px, calc(100vw - 32px))",
					maxWidth: 760,
					padding: 0,
					overflow: "hidden",
					borderRadius: "var(--radius-4)",
					backgroundColor: "var(--color-panel-solid)",
					border: "1px solid var(--gray-a5)",
					boxShadow: "0 24px 64px rgba(0, 0, 0, 0.45)",
				}}
			>
				{/* Header */}
				<Flex
					justify="between"
					align="center"
					px="5"
					py="3"
					style={{
						borderBottom: "1px solid var(--gray-a4)",
						backgroundColor: "var(--gray-a2)",
					}}
				>
					<Flex align="center" gap="2">
						<Flex
							align="center"
							justify="center"
							style={{
								width: 28,
								height: 28,
								borderRadius: "var(--radius-2)",
								backgroundColor: "var(--red-a3)",
								color: "var(--red-10)",
								flexShrink: 0,
							}}
						>
							<Flag16Filled />
						</Flex>
						<Heading size="3" style={{ letterSpacing: "-0.01em" }}>
							{initialFlag?.id
								? isWriter
									? t("ttmlReview.editWriterFlag", "Edit Writer Flag")
									: t("ttmlReview.editFlag", "Edit Flag")
								: isWriter
									? t("ttmlReview.raiseWriterFlag", "Flag Writer")
									: t("ttmlReview.raiseFlag", "Raise Flag")}
						</Heading>
					</Flex>
					<Dialog.Close>
						<IconButton
							variant="ghost"
							color="gray"
							size="1"
							style={{ cursor: "pointer" }}
							aria-label={t("common.close", "Close")}
						>
							<Dismiss16Regular />
						</IconButton>
					</Dialog.Close>
				</Flex>

				{/* Body */}
				<Flex direction="column" gap="4" px="5" py="4">
					{/* Writer Selection & Input */}
					{isWriter && (
						<Flex direction="column" gap="2">
							{availableWriters && availableWriters.length > 0 && (
								<Box>
									<Text
										size="1"
										color="gray"
										weight="bold"
										mb="1"
										as="div"
										style={{ letterSpacing: "0.04em", fontSize: 10.5 }}
									>
										{t(
											"ttmlReview.selectExistingWriter",
											"SELECT FROM TRACK CREDITS",
										)}
									</Text>
									<Flex wrap="wrap" gap="1">
										{availableWriters.map((name) => {
											const isSelected = writerInput === name;
											return (
												<Button
													key={name}
													size="1"
													variant={isSelected ? "solid" : "soft"}
													color={isSelected ? "red" : "gray"}
													onClick={() => setWriterInput(name)}
													style={{ cursor: "pointer" }}
												>
													{name}
												</Button>
											);
										})}
									</Flex>
								</Box>
							)}
							<Box>
								<Text
									size="1"
									color="gray"
									weight="bold"
									mb="1"
									as="div"
									style={{ letterSpacing: "0.04em", fontSize: 10.5 }}
								>
									{t("ttmlReview.writerName", "WRITER NAME")}
								</Text>
								<TextField.Root
									size="2"
									value={writerInput}
									onChange={(e) => setWriterInput(e.target.value)}
									placeholder={t(
										"ttmlReview.writerNamePlaceholder",
										"Enter writer name (e.g. Max Martin)...",
									)}
									style={{ fontFamily: "var(--editor-font-family, inherit)" }}
								/>
							</Box>
						</Flex>
					)}

					{/* Unified Target / Word Selection & Quote Preview */}
					<Box
						style={{
							borderRadius: "var(--radius-3)",
							backgroundColor: "var(--gray-a2)",
							border: "1px solid var(--gray-a4)",
							overflow: "hidden",
						}}
					>
						{!isWriter && lineWords && lineWords.length > 1 && (
							<Box
								px="3"
								py="2"
								style={{
									borderBottom: "1px solid var(--gray-a3)",
								}}
							>
								<Flex justify="between" align="center" mb="2">
									<Text
										size="1"
										color="gray"
										weight="bold"
										style={{ letterSpacing: "0.04em", fontSize: 10.5 }}
									>
										{t("ttmlReview.selectSection", "SECTION TO FLAG")}
									</Text>
									<Button
										size="1"
										variant="ghost"
										color="gray"
										style={{ cursor: "pointer", fontSize: 11 }}
										onClick={() => {
											setRangeStart(0);
											setRangeEnd(lineWords.length - 1);
										}}
									>
										{t("ttmlReview.entireLine", "Entire Line")}
									</Button>
								</Flex>
								<Flex wrap="wrap" gap="1" align="center">
									{lineWords.map((w, idx) => {
										const isSpace =
											w.word.length > 0 && w.word.trim().length === 0;
										if (isSpace) {
											return (
												<span
													key={w.id || idx}
													style={{
														display: "inline-block",
														width: "3px",
													}}
												/>
											);
										}
										const inRange = idx >= rangeStart && idx <= rangeEnd;
										return (
											<button
												type="button"
												key={w.id || idx}
												style={{
													cursor: "pointer",
													fontFamily: "var(--editor-font-family, inherit)",
													whiteSpace: "pre-wrap",
													fontSize: 12.5,
													fontWeight: inRange ? 600 : 500,
													padding: "3px 8px",
													borderRadius: "var(--radius-2)",
													border: inRange
														? "1px solid var(--red-8)"
														: "1px solid var(--gray-a5)",
													backgroundColor: inRange
														? "var(--red-a4)"
														: "var(--gray-a3)",
													color: inRange ? "var(--red-11)" : "var(--gray-11)",
													transition:
														"background-color 0.12s ease, border-color 0.12s ease, color 0.12s ease",
												}}
												onClick={() => {
													if (rangeStart === idx && rangeEnd === idx) {
														return;
													}
													if (idx < rangeStart) {
														setRangeStart(idx);
													} else if (idx > rangeEnd) {
														setRangeEnd(idx);
													} else {
														setRangeStart(idx);
														setRangeEnd(idx);
													}
												}}
											>
												{w.word}
											</button>
										);
									})}
								</Flex>
							</Box>
						)}

						{/* Quoted lyric snippet with clean inset accent bar */}
						<Flex
							align="center"
							gap="2"
							px="3"
							py="2"
							style={{
								backgroundColor: "var(--red-a2)",
							}}
						>
							<Box
								style={{
									width: 3,
									alignSelf: "stretch",
									minHeight: 18,
									borderRadius: 99,
									backgroundColor: "var(--red-9)",
									flexShrink: 0,
								}}
							/>
							<Text
								size="2"
								weight="medium"
								style={{
									fontStyle: "italic",
									color: "var(--gray-12)",
									fontFamily: "var(--editor-font-family, inherit)",
									lineHeight: 1.4,
								}}
							>
								&ldquo;{currentQuoted}&rdquo;
							</Text>
						</Flex>
					</Box>

					{/* Template categories */}
					<Box>
						<Text
							size="1"
							color="gray"
							weight="bold"
							mb="2"
							as="div"
							style={{ letterSpacing: "0.04em", fontSize: 10.5 }}
						>
							{t("ttmlReview.whatIsWrong", "WHAT'S WRONG?")}
						</Text>
						<Flex wrap="wrap" gap="2">
							{(isWriter ? WRITER_CATEGORIES : BUILTIN_CATEGORIES).map(
								(cat) => {
									const isSelected = tpl === cat;
									return (
										<button
											type="button"
											key={cat}
											onClick={() => handleCategoryClick(cat)}
											style={{
												display: "inline-flex",
												alignItems: "center",
												gap: 6,
												height: 30,
												padding: "0 10px",
												borderRadius: "var(--radius-2)",
												border: isSelected
													? "1px solid var(--red-9)"
													: "1px solid var(--gray-a5)",
												backgroundColor: isSelected
													? "var(--red-9)"
													: "var(--gray-a3)",
												color: isSelected ? "#ffffff" : "var(--gray-12)",
												fontSize: 12.5,
												fontWeight: isSelected ? 600 : 500,
												cursor: "pointer",
												boxShadow: isSelected
													? "0 2px 10px var(--red-a5)"
													: "none",
												transition:
													"background-color 0.12s ease, border-color 0.12s ease, box-shadow 0.12s ease",
											}}
										>
											<span
												style={{
													display: "inline-flex",
													alignItems: "center",
													opacity: isSelected ? 1 : 0.75,
												}}
											>
												{CATEGORY_ICONS[cat]}
											</span>
											<span>{cat}</span>
										</button>
									);
								},
							)}
						</Flex>
					</Box>

					{/* Built-in Quick Presets (lines only) */}
					{!isWriter && (
						<Box>
							<Flex justify="between" align="center" mb="2" wrap="wrap" gap="2">
								<Text
									size="1"
									color="gray"
									weight="bold"
									style={{ letterSpacing: "0.04em", fontSize: 10.5 }}
								>
									{t("ttmlReview.quickPresets", "QUICK PRESETS")}
								</Text>
								<Flex gap="1" wrap="wrap">
									{(["All", ...QUICK_PRESET_GROUPS] as const).map((group) => {
										const active = quickGroup === group;
										return (
											<button
												type="button"
												key={group}
												onClick={() => setQuickGroup(group)}
												style={{
													fontSize: 11,
													fontWeight: active ? 600 : 500,
													padding: "2px 8px",
													borderRadius: "var(--radius-2)",
													border: active
														? "1px solid var(--red-8)"
														: "1px solid var(--gray-a4)",
													backgroundColor: active
														? "var(--red-a4)"
														: "transparent",
													color: active ? "var(--red-11)" : "var(--gray-10)",
													cursor: "pointer",
												}}
											>
												{group}
											</button>
										);
									})}
								</Flex>
							</Flex>
							<Box
								style={{
									maxHeight: 150,
									overflowY: "auto",
									display: "grid",
									gridTemplateColumns: "repeat(auto-fill, minmax(175px, 1fr))",
									gap: 6,
									paddingRight: 2,
								}}
							>
								{BUILTIN_QUICK_PRESETS.filter(
									(p) => quickGroup === "All" || p.group === quickGroup,
								).map((preset) => {
									const isActive = notes.trim() === preset.note;
									return (
										<button
											type="button"
											key={preset.id}
											onClick={() => applyQuickPreset(preset)}
											style={{
												textAlign: "left",
												fontSize: 12,
												fontWeight: isActive ? 600 : 500,
												padding: "6px 10px",
												borderRadius: "var(--radius-2)",
												border: isActive
													? "1px solid var(--red-8)"
													: "1px solid var(--gray-a4)",
												backgroundColor: isActive
													? "var(--red-a4)"
													: "var(--gray-a2)",
												color: isActive ? "var(--red-11)" : "var(--gray-12)",
												cursor: "pointer",
												transition:
													"background-color 0.12s ease, border-color 0.12s ease",
											}}
										>
											{preset.label}
										</button>
									);
								})}
							</Box>
						</Box>
					)}

					{/* Custom presets if any */}
					{presets.length > 0 && (
						<Box>
							<Text
								size="1"
								color="gray"
								weight="bold"
								mb="2"
								as="div"
								style={{ letterSpacing: "0.04em", fontSize: 10.5 }}
							>
								{t("ttmlReview.yourPresets", "YOUR PRESETS")}
							</Text>
							<Flex wrap="wrap" gap="2">
								{presets.map((preset) => {
									const isSelected = tpl === preset.name;
									return (
										<Flex
											key={preset.name}
											align="center"
											gap="1"
											style={{
												height: 30,
												padding: "0 4px 0 10px",
												borderRadius: "var(--radius-2)",
												border: isSelected
													? "1px solid var(--red-9)"
													: "1px solid var(--gray-a5)",
												backgroundColor: isSelected
													? "var(--red-9)"
													: "var(--gray-a3)",
												color: isSelected ? "#fff" : "var(--gray-12)",
												cursor: "pointer",
												boxShadow: isSelected
													? "0 2px 10px var(--red-a5)"
													: "none",
												transition:
													"background-color 0.12s ease, border-color 0.12s ease",
											}}
											onClick={() => handleCategoryClick(preset.name)}
										>
											<Star16Regular
												style={{
													width: 13,
													height: 13,
													opacity: isSelected ? 1 : 0.6,
													flexShrink: 0,
												}}
											/>
											<Text
												size="2"
												weight={isSelected ? "bold" : "medium"}
												style={{ fontSize: 12.5, paddingRight: 2 }}
											>
												{preset.name}
											</Text>
											<IconButton
												size="1"
												variant="ghost"
												color="gray"
												onClick={(e) => handleDeletePreset(preset.name, e)}
												style={{
													width: 20,
													height: 20,
													borderRadius: "var(--radius-1)",
													color: isSelected ? "#fff" : "var(--gray-10)",
													opacity: 0.75,
													cursor: "pointer",
												}}
												aria-label={`Delete preset ${preset.name}`}
											>
												<Dismiss16Regular style={{ width: 12, height: 12 }} />
											</IconButton>
										</Flex>
									);
								})}
							</Flex>
						</Box>
					)}

					{/* Timing specific parameters */}
					{!isWriter && tpl === "Timing" && (
						<Box
							px="3"
							py="3"
							style={{
								borderRadius: "var(--radius-3)",
								backgroundColor: "var(--gray-a2)",
								border: "1px solid var(--gray-a4)",
							}}
						>
							<Flex align="center" justify="between" wrap="wrap" gap="4">
								<Flex align="center" gap="3">
									<Text size="1" weight="medium" color="gray">
										{t("ttmlReview.timingPart", "Which part")}
									</Text>
									<SegmentedControl.Root
										size="1"
										value={where}
										onValueChange={(val) =>
											handleTimingChange(val as TimingWhere, when)
										}
									>
										<SegmentedControl.Item value="sync">
											{TIMING_WHERE_LABELS.sync}
										</SegmentedControl.Item>
										<SegmentedControl.Item value="start">
											{TIMING_WHERE_LABELS.start}
										</SegmentedControl.Item>
										<SegmentedControl.Item value="end">
											{TIMING_WHERE_LABELS.end}
										</SegmentedControl.Item>
									</SegmentedControl.Root>
								</Flex>

								<Flex align="center" gap="3">
									<Text size="1" weight="medium" color="gray">
										{t("ttmlReview.timingDirection", "Direction")}
									</Text>
									<SegmentedControl.Root
										size="1"
										value={when}
										onValueChange={(val) =>
											handleTimingChange(where, val as TimingWhen)
										}
									>
										<SegmentedControl.Item value="early">
											{TIMING_WHEN_LABELS.early}
										</SegmentedControl.Item>
										<SegmentedControl.Item value="late">
											{TIMING_WHEN_LABELS.late}
										</SegmentedControl.Item>
									</SegmentedControl.Root>
								</Flex>
							</Flex>
						</Box>
					)}

					{/* Note textarea */}
					<Box>
						<Flex justify="between" align="center" mb="1">
							<Text
								size="1"
								color="gray"
								weight="bold"
								style={{ letterSpacing: "0.04em", fontSize: 10.5 }}
							>
								{t("ttmlReview.noteLabel", "NOTE / INSTRUCTIONS")}
							</Text>
							{!isAddingPreset && (
								<Button
									size="1"
									variant="ghost"
									color="gray"
									style={{ cursor: "pointer", fontSize: 11.5 }}
									onClick={() => setIsAddingPreset(true)}
								>
									<Star16Regular style={{ width: 13, height: 13 }} />
									{t("ttmlReview.saveAsPreset", "Save as preset")}
								</Button>
							)}
						</Flex>
						<TextArea
							rows={3}
							value={notes}
							onChange={(e) => setNotes(e.target.value)}
							placeholder={t(
								"ttmlReview.notePlaceholder",
								"How should this be fixed?",
							)}
							style={{
								width: "100%",
								fontSize: 13,
								lineHeight: 1.45,
								resize: "vertical",
							}}
						/>
						{isAddingPreset && (
							<Flex gap="2" align="center" mt="2">
								<TextField.Root
									size="1"
									placeholder={t("ttmlReview.presetName", "Preset name...")}
									value={newPresetName}
									onChange={(e) => setNewPresetName(e.target.value)}
									onKeyDown={(e) => e.key === "Enter" && handleSaveAsPreset()}
									style={{ flex: 1 }}
									autoFocus
								/>
								<Button
									size="1"
									variant="solid"
									color="red"
									style={{ cursor: "pointer" }}
									onClick={handleSaveAsPreset}
								>
									{t("common.add", "Add")}
								</Button>
								<Button
									size="1"
									variant="soft"
									color="gray"
									style={{ cursor: "pointer" }}
									onClick={() => setIsAddingPreset(false)}
								>
									{t("common.cancel", "Cancel")}
								</Button>
							</Flex>
						)}
					</Box>
				</Flex>

				{/* Footer */}
				<Flex
					justify="between"
					align="center"
					px="5"
					py="3"
					style={{
						borderTop: "1px solid var(--gray-a4)",
						backgroundColor: "var(--gray-a2)",
					}}
				>
					{initialFlag?.id && onDelete ? (
						<Button
							color="red"
							variant="soft"
							size="2"
							style={{ cursor: "pointer" }}
							onClick={() => {
								onDelete(initialFlag.id!);
								onClose();
							}}
						>
							<Delete16Regular />
							{t("common.delete", "Delete")}
						</Button>
					) : (
						<Box />
					)}
					<Flex gap="2">
						<Button
							variant="soft"
							color="gray"
							size="2"
							style={{ cursor: "pointer" }}
							onClick={onClose}
						>
							{t("common.cancel", "Cancel")}
						</Button>
						<Button
							variant="solid"
							color="red"
							size="2"
							style={{ cursor: "pointer", fontWeight: 600 }}
							onClick={handleSave}
						>
							<Flag16Filled />
							{initialFlag?.id
								? t("common.save", "Save")
								: t("ttmlReview.raiseFlag", "Raise Flag")}
						</Button>
					</Flex>
				</Flex>
			</Dialog.Content>
		</Dialog.Root>
	);
};
