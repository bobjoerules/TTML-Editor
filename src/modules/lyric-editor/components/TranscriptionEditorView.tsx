import {
	Checkmark16Regular,
	DocumentText24Regular,
} from "@fluentui/react-icons";
import { Badge, Box, Button, Flex, Select, Text } from "@radix-ui/themes";
import { useAtom, useSetAtom } from "jotai";
import { useSetImmerAtom } from "jotai-immer";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	editTranscriptionModeAtom,
	lyricLinesAtom,
} from "$/states/main";
import {
	applyTranscriptionTextToLines,
	linesToTranscriptionText,
	type TranscriptionDelimiter,
} from "../utils/transcription";

export function TranscriptionEditorView() {
	const { t } = useTranslation();
	const [lyricLines] = useAtom(lyricLinesAtom);
	const setLyricLines = useSetImmerAtom(lyricLinesAtom);
	const setTranscriptionMode = useSetAtom(editTranscriptionModeAtom);

	const [delimiter, setDelimiter] = useState<TranscriptionDelimiter>("|");
	const [draft, setDraft] = useState(() =>
		linesToTranscriptionText(lyricLines.lyricLines, "|"),
	);
	const isFocusedRef = useRef(false);
	const dirtyRef = useRef(false);
	const draftRef = useRef(draft);
	draftRef.current = draft;

	const commitDraft = useCallback(
		(nextText: string, activeDelimiter: TranscriptionDelimiter) => {
			setLyricLines((state) => {
				state.lyricLines = applyTranscriptionTextToLines(
					state.lyricLines,
					nextText,
					activeDelimiter,
				);
			});
			dirtyRef.current = false;
		},
		[setLyricLines],
	);

	// Keep text synced when external edits (undo/redo, auto-segment, file load) happen while not typing
	useEffect(() => {
		if (!isFocusedRef.current && !dirtyRef.current) {
			setDraft(linesToTranscriptionText(lyricLines.lyricLines, delimiter));
		}
	}, [lyricLines.lyricLines, delimiter]);

	// Debounced live apply while typing
	useEffect(() => {
		if (!dirtyRef.current) return;
		const timer = window.setTimeout(() => {
			commitDraft(draftRef.current, delimiter);
		}, 250);
		return () => window.clearTimeout(timer);
	}, [draft, delimiter, commitDraft]);

	// Flush any pending edits on unmount
	useEffect(() => {
		return () => {
			if (dirtyRef.current) {
				commitDraft(draftRef.current, delimiter);
			}
		};
	}, [commitDraft, delimiter]);

	const handleDelimiterChange = (nextDelimiter: TranscriptionDelimiter) => {
		if (dirtyRef.current) {
			commitDraft(draftRef.current, delimiter);
		}
		setDelimiter(nextDelimiter);
		setDraft(linesToTranscriptionText(lyricLines.lyricLines, nextDelimiter));
	};

	const stats = useMemo(() => {
		const lines = draft.split(/\r?\n/);
		let syllables = 0;
		for (const line of lines) {
			const clean = line.replace(/^\[bg\]\s*/i, "").trim();
			if (!clean) continue;
			for (const word of clean.split(/\s+/)) {
				syllables += word.split(delimiter).filter(Boolean).length;
			}
		}
		return { lines: lines.length, syllables };
	}, [draft, delimiter]);

	return (
		<Flex
			direction="column"
			flexGrow="1"
			style={{ height: "100%", minHeight: 0 }}
		>
			<Flex
				align="center"
				justify="between"
				gap="3"
				px="4"
				py="2"
				wrap="wrap"
				style={{
					borderBottom: "1px solid var(--gray-a4)",
					backgroundColor: "var(--gray-a2)",
					flexShrink: 0,
				}}
			>
				<Flex align="center" gap="2" wrap="wrap">
					<DocumentText24Regular style={{ color: "var(--accent-11)" }} />
					<Text size="2" weight="bold">
						{t("lyricEditor.transcription.title", "Transcription Mode")}
					</Text>
					<Badge variant="soft" color="gray">
						{stats.lines} {t("lyricEditor.transcription.lines", "lines")} ·{" "}
						{stats.syllables}{" "}
						{t("lyricEditor.transcription.syllables", "syllables")}
					</Badge>
					<Text size="1" color="gray">
						{t(
							"lyricEditor.transcription.hint",
							`Use ${delimiter} to split syllables (e.g. Hel${delimiter}lo world) and [bg] for background lines`,
						)}
					</Text>
				</Flex>

				<Flex align="center" gap="2">
					<Flex align="center" gap="1">
						<Text size="1" color="gray">
							{t("lyricEditor.transcription.splitChar", "Split:")}
						</Text>
						<Select.Root
							size="1"
							value={delimiter}
							onValueChange={(v) =>
								handleDelimiterChange(v as TranscriptionDelimiter)
							}
						>
							<Select.Trigger />
							<Select.Content>
								<Select.Item value="|">| (Pipe)</Select.Item>
								<Select.Item value="/">/ (Slash)</Select.Item>
							</Select.Content>
						</Select.Root>
					</Flex>
					<Button
						size="1"
						variant="soft"
						onClick={() => {
							if (dirtyRef.current) {
								commitDraft(draftRef.current, delimiter);
							}
							setTranscriptionMode(false);
						}}
						style={{ cursor: "pointer" }}
					>
						<Checkmark16Regular />
						{t("lyricEditor.transcription.done", "Visual Editor")}
					</Button>
				</Flex>
			</Flex>

			<Box flexGrow="1" style={{ minHeight: 0, padding: "12px 16px" }}>
				<textarea
					value={draft}
					spellCheck={false}
					onFocus={() => {
						isFocusedRef.current = true;
					}}
					onBlur={() => {
						isFocusedRef.current = false;
						if (dirtyRef.current) {
							commitDraft(draftRef.current, delimiter);
						}
					}}
					onChange={(e) => {
						dirtyRef.current = true;
						setDraft(e.target.value);
					}}
					placeholder={t(
						"lyricEditor.transcription.placeholder",
						"Type or paste lyrics here...\nUse | between syllables (e.g. Hel|lo world)\nPrefix background vocals with [bg]",
					)}
					style={{
						width: "100%",
						height: "100%",
						resize: "none",
						border: "1px solid var(--gray-a5)",
						borderRadius: "var(--radius-3)",
						backgroundColor: "var(--color-panel-solid)",
						color: "var(--gray-12)",
						padding: "16px 20px",
						fontFamily:
							'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
						fontSize: "14px",
						lineHeight: 1.75,
						outline: "none",
						boxSizing: "border-box",
					}}
				/>
			</Box>
		</Flex>
	);
}
