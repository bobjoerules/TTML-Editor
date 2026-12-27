import {
	Bot24Regular,
	Dismiss16Regular,
	Flag16Regular,
} from "@fluentui/react-icons";
import {
	Badge,
	Box,
	Button,
	Card,
	Flex,
	Heading,
	IconButton,
	Switch,
	Text,
} from "@radix-ui/themes";
import { useAtomValue } from "jotai";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
	aiSidebarBaseUrlAtom,
	aiSidebarModelAtom,
} from "$/modules/settings/states";
import { lyricLinesAtom } from "$/states/main";
import type { TTMLLyric } from "$/types/ttml";
import { type AiCheckIssue, requestAiCheck } from "./logic";
import { aiSidebarApiKeyAtom } from "./states";

export interface AiSidebarProps {
	lyricsOverride?: TTMLLyric;
	onClose?: () => void;
	onFlagIssue?: (issue: AiCheckIssue) => void;
	onAutoFlagIssues?: (issues: AiCheckIssue[]) => void;
}

export function AiSidebar({
	lyricsOverride,
	onClose,
	onFlagIssue,
	onAutoFlagIssues,
}: AiSidebarProps = {}) {
	const baseUrl = useAtomValue(aiSidebarBaseUrlAtom);
	const model = useAtomValue(aiSidebarModelAtom);
	const apiKey = useAtomValue(aiSidebarApiKeyAtom);
	const storeLyrics = useAtomValue(lyricLinesAtom);
	const lyrics = lyricsOverride ?? storeLyrics;
	const [issues, setIssues] = useState<AiCheckIssue[] | null>(null);
	const [autoFlagOnCheck, setAutoFlagOnCheck] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const { t } = useTranslation();

	const canFlag = Boolean(onFlagIssue || onAutoFlagIssues);

	const runCheck = async () => {
		setLoading(true);
		setError(null);
		try {
			const found = await requestAiCheck({
				baseUrl,
				model,
				apiKey,
				lyrics,
			});
			setIssues(found);
			if (autoFlagOnCheck && found.length > 0 && onAutoFlagIssues) {
				onAutoFlagIssues(found);
			}
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setLoading(false);
		}
	};

	return (
		<Flex
			direction="column"
			gap="3"
			height="100%"
			p="3"
			style={{
				overflow: "hidden",
				minHeight: 0,
				minWidth: 0,
				borderLeft: "1px solid var(--gray-a5)",
			}}
		>
			<Flex align="center" justify="between" gap="2">
				<Flex align="center" gap="2">
					<Bot24Regular />
					<Heading size="4">{t("aiSidebar.checkTitle", "AI Checker")}</Heading>
				</Flex>
				{onClose && (
					<IconButton
						size="1"
						variant="ghost"
						color="gray"
						onClick={onClose}
						style={{ cursor: "pointer" }}
						aria-label={t("common.close", "Close")}
					>
						<Dismiss16Regular />
					</IconButton>
				)}
			</Flex>
			<Text size="1" color="gray">
				{t(
					"aiSidebar.checkDisclaimer",
					"Checks spelling, capitalization, punctuation, and minor TTML transcription mistakes. Does not check audio timing.",
				)}
			</Text>
			{canFlag && onAutoFlagIssues && (
				<Flex align="center" justify="between" gap="2">
					<Text as="label" htmlFor="chk-ai-auto-flag" size="1" color="gray">
						{t("aiSidebar.autoFlagToggle", "Auto-flag found issues")}
					</Text>
					<Switch
						id="chk-ai-auto-flag"
						size="1"
						checked={autoFlagOnCheck}
						onCheckedChange={setAutoFlagOnCheck}
					/>
				</Flex>
			)}
			<Flex gap="2">
				<Button
					onClick={runCheck}
					loading={loading}
					disabled={lyrics.lyricLines.length === 0}
					style={{ flex: 1, cursor: "pointer" }}
				>
					{t("aiSidebar.runCheck", "Check TTML")}
				</Button>
				{onAutoFlagIssues && issues && issues.length > 0 && (
					<Button
						color="red"
						variant="soft"
						onClick={() => onAutoFlagIssues(issues)}
						style={{ cursor: "pointer" }}
					>
						<Flag16Regular />
						{t("aiSidebar.flagAll", "Flag All")} ({issues.length})
					</Button>
				)}
			</Flex>
			{lyrics.lyricLines.length === 0 && (
				<Text size="1" color="gray">
					{t(
						"aiSidebar.emptyProject",
						"Open a TTML with lyrics before running the checker.",
					)}
				</Text>
			)}
			<Card
				style={{
					flex: 1,
					minHeight: 0,
					overflow: "hidden",
					minWidth: 0,
				}}
			>
				<Box height="100%" style={{ overflowY: "auto", overflowX: "hidden" }}>
					{error ? (
						<Text color="red" size="2">
							{error}
						</Text>
					) : issues === null ? (
						<Text color="gray" size="2">
							{t(
								"aiSidebar.checkEmpty",
								"Click Check TTML to scan for typos, missing commas, capitalization, and transcription issues.",
							)}
						</Text>
					) : issues.length === 0 ? (
						<Text color="green" size="2">
							{t(
								"aiSidebar.noIssues",
								"No spelling, punctuation, or capitalization issues found.",
							)}
						</Text>
					) : (
						<Flex direction="column" gap="2">
							{issues.map((issue, idx) => (
								<Card
									key={`${issue.lineIndex}-${issue.category}-${idx}`}
									size="1"
									style={{
										backgroundColor: "var(--gray-a2)",
										border: "1px solid var(--gray-a4)",
									}}
								>
									<Flex direction="column" gap="1">
										<Flex align="center" justify="between" gap="2">
											<Flex align="center" gap="1" wrap="wrap">
												<Badge size="1" color="red" variant="soft">
													{issue.category}
												</Badge>
												<Badge size="1" color="gray" variant="surface">
													Line #{issue.lineIndex + 1}
												</Badge>
											</Flex>
											{onFlagIssue && (
												<Button
													size="1"
													variant="ghost"
													color="red"
													onClick={() => onFlagIssue(issue)}
													style={{ cursor: "pointer" }}
												>
													<Flag16Regular />
													{t("aiSidebar.flagOne", "Flag")}
												</Button>
											)}
										</Flex>
										{(issue.quotedText || issue.suggestion) && (
											<Text size="1">
												{issue.quotedText && (
													<Text weight="bold">&ldquo;{issue.quotedText}&rdquo;</Text>
												)}
												{issue.suggestion &&
													issue.suggestion !== issue.quotedText && (
														<>
															{" "}→{" "}
															<Text color="green" weight="medium">
																&ldquo;{issue.suggestion}&rdquo;
															</Text>
														</>
													)}
											</Text>
										)}
										<Text size="1" color="gray">
											{issue.note}
										</Text>
									</Flex>
								</Card>
							))}
						</Flex>
					)}
				</Box>
			</Card>
			<Box>
				<Text size="1" color="gray">
					{t(
						"aiSidebar.dataNotice",
						"Checks send this track’s lyric text, metadata, and sections to your configured AI provider.",
					)}
				</Text>
			</Box>
		</Flex>
	);
}
