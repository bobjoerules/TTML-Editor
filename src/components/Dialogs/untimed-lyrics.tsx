import { Warning24Regular } from "@fluentui/react-icons";
import {
	Badge,
	Box,
	Button,
	Dialog,
	Flex,
	ScrollArea,
	Text,
} from "@radix-ui/themes";
import { useAtom, useStore } from "jotai";
import { useTranslation } from "react-i18next";
import { audioEngine } from "$/modules/audio/audio-engine";
import { currentTimeAtom } from "$/modules/audio/states/index.ts";
import {
	type UntimedLyricIssue,
	untimedLyricsDialogAtom,
} from "$/states/dialogs";
import { selectedLinesAtom, selectedWordsAtom } from "$/states/main";

export const UntimedLyricsDialog = () => {
	const [dialogState, setDialogState] = useAtom(untimedLyricsDialogAtom);
	const store = useStore();
	const { t } = useTranslation();

	const close = () => {
		setDialogState((prev) => ({ ...prev, open: false }));
	};

	const jumpToIssue = (issue: UntimedLyricIssue) => {
		store.set(selectedLinesAtom, new Set([issue.lineId]));
		store.set(selectedWordsAtom, new Set([issue.wordId]));
		audioEngine.seekMusic(issue.lineStartTime / 1000);
		store.set(currentTimeAtom, issue.lineStartTime);
		close();
	};

	const handleExportAnyway = () => {
		const action = dialogState.onExportAnyway;
		close();
		action?.();
	};

	const firstIssue = dialogState.issues[0];
	const visibleIssues = dialogState.issues.slice(0, 50);
	const remainingCount = dialogState.issues.length - visibleIssues.length;

	return (
		<Dialog.Root
			open={dialogState.open}
			onOpenChange={(open) => {
				if (!open) close();
			}}
		>
			<Dialog.Content style={{ maxWidth: 480 }}>
				<Flex align="center" gap="2" mb="2">
					<Box style={{ color: "var(--amber-9)", display: "flex" }}>
						<Warning24Regular />
					</Box>
					<Dialog.Title mb="0">
						{t("confirmDialog.untimedLyrics.title", "Untimed Lyrics Detected")}
					</Dialog.Title>
				</Flex>

				<Flex gap="2" wrap="wrap" mb="3">
					{dialogState.untimedLineCount > 0 && (
						<Badge color="amber" variant="soft">
							{dialogState.untimedLineCount}{" "}
							{dialogState.untimedLineCount === 1
								? t("confirmDialog.untimedLyrics.lineSingular", "untimed line")
								: t("confirmDialog.untimedLyrics.linePlural", "untimed lines")}
						</Badge>
					)}
					{dialogState.untimedWordCount > 0 && (
						<Badge color="amber" variant="soft">
							{dialogState.untimedWordCount}{" "}
							{dialogState.untimedWordCount === 1
								? t("confirmDialog.untimedLyrics.wordSingular", "untimed word")
								: t("confirmDialog.untimedLyrics.wordPlural", "untimed words")}
						</Badge>
					)}
				</Flex>

				<Dialog.Description size="2" color="gray" mb="3">
					{t(
						"confirmDialog.untimedLyrics.subtitle",
						"Click any line below to jump directly to it and fix its timing, or export anyway.",
					)}
				</Dialog.Description>

				{visibleIssues.length > 0 && (
					<ScrollArea
						type="auto"
						scrollbars="vertical"
						style={{
							maxHeight: 220,
							border: "1px solid var(--gray-a4)",
							borderRadius: "var(--radius-3)",
							background: "var(--gray-a2)",
						}}
					>
						<Flex direction="column" p="2" gap="1">
							{visibleIssues.map((issue) => (
								<Button
									key={issue.lineId}
									variant="ghost"
									color="gray"
									onClick={() => jumpToIssue(issue)}
									style={{
										justifyContent: "space-between",
										height: "auto",
										padding: "6px 8px",
										margin: 0,
										width: "100%",
										cursor: "pointer",
									}}
								>
									<Flex align="center" gap="2" style={{ minWidth: 0, flex: 1 }}>
										<Badge size="1" variant="surface" color="gray">
											{t("confirmDialog.untimedLyrics.lineBadge", "Line {line}", {
												line: issue.lineNumber,
											})}
										</Badge>
										<Text
											size="2"
											truncate
											style={{
												color: "var(--gray-12)",
												textAlign: "left",
											}}
										>
											{issue.lineText || "—"}
										</Text>
									</Flex>
									<Badge
										size="1"
										color={issue.entireLineUntimed ? "red" : "amber"}
										variant="soft"
									>
										{issue.entireLineUntimed
											? t("confirmDialog.untimedLyrics.lineUntimed", "Line untimed")
											: t(
													"confirmDialog.untimedLyrics.wordsUntimed",
													"{count} untimed",
													{ count: issue.untimedWordCount },
												)}
									</Badge>
								</Button>
							))}
							{remainingCount > 0 && (
								<Text size="1" color="gray" align="center" py="1">
									{t(
										"confirmDialog.untimedLyrics.moreLines",
										"+{count} more lines with untimed words",
										{ count: remainingCount },
									)}
								</Text>
							)}
						</Flex>
					</ScrollArea>
				)}

				<Flex gap="2" mt="4" justify="end" wrap="wrap">
					<Button variant="soft" color="gray" onClick={close}>
						{t("confirmDialog.cancel", "Cancel")}
					</Button>
					<Button variant="soft" color="amber" onClick={handleExportAnyway}>
						{t("confirmDialog.untimedLyrics.exportAnyway", "Export Anyway")}
					</Button>
					{firstIssue && (
						<Button onClick={() => jumpToIssue(firstIssue)}>
							{t(
								"confirmDialog.untimedLyrics.fixIt",
								"Jump to First Untimed",
							)}
						</Button>
					)}
				</Flex>
			</Dialog.Content>
		</Dialog.Root>
	);
};
