import {
	Checkmark16Regular,
	DocumentText24Regular,
	Sparkle16Regular,
} from "@fluentui/react-icons";
import { Badge, Box, Button, Flex, Select, Spinner, Text } from "@radix-ui/themes";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useSetImmerAtom } from "jotai-immer";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { aiSidebarApiKeyAtom } from "$/modules/ai-sidebar/states";
import {
	aiSidebarBaseUrlAtom,
	aiSidebarModelAtom,
	autoSplitTrailingSpaceOnInputAtom,
} from "$/modules/settings/states";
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
	const aiBaseUrl = useAtomValue(aiSidebarBaseUrlAtom);
	const aiModel = useAtomValue(aiSidebarModelAtom);
	const aiApiKey = useAtomValue(aiSidebarApiKeyAtom);
	const autoSplitTrailingSpaceOnInput = useAtomValue(
		autoSplitTrailingSpaceOnInputAtom,
	);

	const [delimiter, setDelimiter] = useState<TranscriptionDelimiter>("|");
	const [isProofreading, setIsProofreading] = useState(false);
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
					{ splitTrailingSpaces: autoSplitTrailingSpaceOnInput },
				);
			});
			dirtyRef.current = false;
		},
		[setLyricLines, autoSplitTrailingSpaceOnInput],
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
		let nextLines = lyricLines.lyricLines;
		if (dirtyRef.current) {
			nextLines = applyTranscriptionTextToLines(
				nextLines,
				draftRef.current,
				delimiter,
				{ splitTrailingSpaces: autoSplitTrailingSpaceOnInput },
			);
			setLyricLines((state) => {
				state.lyricLines = nextLines;
			});
			dirtyRef.current = false;
		}
		setDelimiter(nextDelimiter);
		setDraft(linesToTranscriptionText(nextLines, nextDelimiter));
	};

	const handleAiProofread = async () => {
		if (!draft.trim()) return;
		if (!aiApiKey.trim()) {
			toast.info(
				t(
					"lyricEditor.transcription.missingAiKey",
					"Set an AI API key in Settings -> AI to use AI proofreading.",
				),
			);
			return;
		}
		setIsProofreading(true);
		try {
			const endpoint = `${aiBaseUrl.replace(/\/+$/, "")}/chat/completions`;
			const res = await fetch(endpoint, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${aiApiKey.trim()}`,
				},
				body: JSON.stringify({
					model: aiModel || "gpt-4o-mini",
					temperature: 0.1,
					messages: [
						{
							role: "system",
							content: `You proofread song lyric transcriptions for grammar, spelling, capitalization, and punctuation mistakes.\nStrict rules:\n1. Keep the exact same number of lines and line order.\n2. Preserve all "${delimiter}" syllable split markers and "[bg] " prefixes.\n3. Only fix clear grammar, spelling, apostrophe, or punctuation errors—do not rewrite lyrics or change slang intentionally used in songs (like gonna, wanna, ain't, 'cause).\n4. Return ONLY the corrected plain text, with no markdown fences or commentary.`,
						},
						{ role: "user", content: draft },
					],
				}),
			});
			if (!res.ok) {
				throw new Error(`HTTP ${res.status}`);
			}
			const json = await res.json();
			const content: string | undefined =
				json?.choices?.[0]?.message?.content;
			if (!content?.trim()) {
				throw new Error("Empty AI response");
			}
			const cleaned = content
				.replace(/^```[^\n]*\n?/i, "")
				.replace(/\n?```$/i, "");
			dirtyRef.current = true;
			setDraft(cleaned);
			commitDraft(cleaned, delimiter);
			toast.success(
				t(
					"lyricEditor.transcription.proofreadDone",
					"AI grammar proofread applied!",
				),
			);
		} catch (err) {
			toast.error(
				t("lyricEditor.transcription.proofreadFailed", {
					error: err instanceof Error ? err.message : String(err),
					defaultValue: `AI proofread failed: ${err instanceof Error ? err.message : String(err)}`,
				}),
			);
		} finally {
			setIsProofreading(false);
		}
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
						color="indigo"
						disabled={isProofreading || !draft.trim()}
						onClick={() => void handleAiProofread()}
						style={{ cursor: isProofreading ? "default" : "pointer" }}
					>
						{isProofreading ? <Spinner size="1" /> : <Sparkle16Regular />}
						{isProofreading
							? t("lyricEditor.transcription.proofreading", "Proofreading...")
							: t("lyricEditor.transcription.aiProofread", "AI Proofread")}
					</Button>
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
