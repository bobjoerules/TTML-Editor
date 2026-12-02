import {
	ArrowAutofitWidth20Regular,
	ArrowDownload20Regular,
	ArrowSync20Regular,
	Broom20Regular,
	CheckboxChecked20Regular,
	Clock20Regular,
	Cut20Regular,
	Flag20Regular,
	LinkMultiple20Regular,
	MusicNote220Regular,
	People20Regular,
	Person20Regular,
	PlugConnected20Regular,
	TextGrammarCheckmark20Regular,
	TextGrammarWand20Regular,
	Timer20Regular,
} from "@fluentui/react-icons";
import { Button, DropdownMenu, Flex } from "@radix-ui/themes";
import { isTauri } from "@tauri-apps/api/core";
import { useAtom, useSetAtom } from "jotai";
import { Toolbar } from "radix-ui";
import type { CSSProperties } from "react";
import { Trans, useTranslation } from "react-i18next";
import {
	downloaderInitialQueryAtom,
	downloaderOpenAtom,
} from "$/modules/downloader/states";
import { pluginManager } from "$/modules/plugins/plugin-manager";
import { lyricLinesAtom } from "$/states/main";
import { formatKeyBindings } from "$/utils/keybindings";
import { useTopMenuActions } from "../useTopMenuActions";

type ToolMenuProps = {
	variant: "toolbar" | "submenu";
	triggerStyle?: CSSProperties;
	buttonStyle?: CSSProperties;
};

const ToolMenuItems = () => {
	const { t } = useTranslation();
	const menu = useTopMenuActions();
	const [lyricLines, setLyricLines] = useAtom(lyricLinesAtom);
	const openDownloader = useSetAtom(downloaderOpenAtom);
	const setDownloaderInitialQuery = useSetAtom(downloaderInitialQueryAtom);

	const getShortcut = (key: string[] | undefined) =>
		key ? formatKeyBindings(key) : undefined;

	const tools = pluginManager.getTools();

	const onRunPluginTool = (pluginId: string) => async () => {
		try {
			const nextLines = await pluginManager.runTool(
				pluginId,
				lyricLines.lyricLines,
			);
			setLyricLines((prev) => ({
				...prev,
				lyricLines: nextLines,
			}));
		} catch (e) {
			console.error(`Failed to run tool ${pluginId}:`, e);
		}
	};

	const iconStyle: CSSProperties = { width: 15, height: 15, flexShrink: 0 };

	return (
		<>
			<DropdownMenu.Item
				onSelect={menu.onAutoSegment}
				shortcut={getShortcut(menu.autoSegmentKey)}
			>
				<Flex align="center" gap="2">
					<Cut20Regular style={iconStyle} />
					{t("topBar.menu.autoSegment", "Auto Segment")}
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Sub>
				<DropdownMenu.SubTrigger>
					<Flex align="center" gap="2">
						<TextGrammarWand20Regular style={iconStyle} />
						{t("topBar.menu.segmentationTools", "Segmentation Tools")}
					</Flex>
				</DropdownMenu.SubTrigger>
				<DropdownMenu.SubContent>
					<DropdownMenu.Item onSelect={menu.onRubySegment}>
						{t("topBar.menu.rubySegment", "Ruby Segmentation")}
					</DropdownMenu.Item>
					<DropdownMenu.Item onSelect={menu.onOpenAdvancedSegmentation}>
						{t("topBar.menu.advancedSegment", "Advanced Segmentation...")}
					</DropdownMenu.Item>
					<DropdownMenu.Item onSelect={menu.onOpenLearnedSplits}>
						{t("topBar.menu.learnedSplits", "Learned Splits...")}
					</DropdownMenu.Item>
				</DropdownMenu.SubContent>
			</DropdownMenu.Sub>
			<DropdownMenu.Item onSelect={menu.onSyncLineTimestamps}>
				<Flex align="center" gap="2">
					<ArrowSync20Regular style={iconStyle} />
					{t("topBar.menu.syncLineTimestamps", "Sync Line Timestamps")}
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={menu.onAutoDuetBySinger}>
				<Flex align="center" gap="2">
					<People20Regular style={iconStyle} />
					{t("topBar.menu.autoDuetBySinger", "Auto Duet Based on Singer")}
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item onSelect={menu.onOpenTimeShift}>
				<Flex align="center" gap="2">
					<Clock20Regular style={iconStyle} />
					{t("topBar.menu.timeShift", "Time Shift...")}
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={menu.onOpenTimeStretch}>
				<Flex align="center" gap="2">
					<ArrowAutofitWidth20Regular style={iconStyle} />
					{t("topBar.menu.timeStretch", "Time Stretch...")}
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item
				onSelect={menu.onOpenTTMLChecklist}
				shortcut={getShortcut(menu.ttmlChecklistKey)}
			>
				<Flex align="center" gap="2">
					<CheckboxChecked20Regular style={iconStyle} />
					{t("topBar.menu.ttmlChecklist", "TTML Checklist...")}
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item
				onSelect={menu.onOpenTTMLReview}
				shortcut={getShortcut(menu.ttmlReviewKey)}
			>
				<Flex align="center" gap="2">
					<Flag20Regular style={iconStyle} />
					{t("topBar.menu.ttmlReview", "Review TTML...")}
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={menu.onOpenGrammarCheck}>
				<Flex align="center" gap="2">
					<TextGrammarCheckmark20Regular style={iconStyle} />
					{t("topBar.menu.grammarCheck", "Grammar and Spelling Check...")}
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={menu.onOpenCensorWords}>
				<Flex align="center" gap="2">
					<Broom20Regular style={iconStyle} />
					{t("topBar.menu.censorWords", "Search Bad Words & Clean Version…")}
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={menu.onOpenStatsAndProfiles}>
				<Flex align="center" gap="2">
					<Person20Regular style={iconStyle} />
					{t("topBar.menu.statsAndProfiles", "User Profiles & Stats...")}
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item
				onSelect={menu.onOpenSpotMatch}
				shortcut={getShortcut(menu.spotMatchKey)}
			>
				<Flex align="center" gap="2">
					<LinkMultiple20Regular style={iconStyle} />
					{t("topBar.menu.spotMatch", "SpotMatch (Alternate Spotify IDs)...")}
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={menu.onDownloadAudio}>
				<Flex align="center" gap="2">
					<MusicNote220Regular style={iconStyle} />
					{t("topBar.menu.downloadAudio", "Download Audio...")}
				</Flex>
			</DropdownMenu.Item>
			{isTauri() && (
				<DropdownMenu.Item
					onSelect={() => {
						const metadata = lyricLines.metadata;
						const title = metadata.find(
							(m) => (m.key || "").toLowerCase() === "title",
						)?.value[0];
						const artist = metadata.find(
							(m) => (m.key || "").toLowerCase() === "artist",
						)?.value[0];
						const q = [artist, title].filter(Boolean).join(" ").trim();
						setDownloaderInitialQuery(q || null);
						openDownloader(true);
					}}
				>
					<Flex align="center" gap="2">
						<ArrowDownload20Regular style={iconStyle} />
						{t("topBar.menu.mediaDownloader", "Media Downloader (yt-dlp)...")}
					</Flex>
				</DropdownMenu.Item>
			)}
			<DropdownMenu.Item onSelect={menu.onOpenLatencyTest}>
				<Flex align="center" gap="2">
					<Timer20Regular style={iconStyle} />
					{t("settingsDialog.common.latencyTest", "Latency Test...")}
				</Flex>
			</DropdownMenu.Item>

			{tools.length > 0 && <DropdownMenu.Separator />}
			{tools.map((tool) => (
				<DropdownMenu.Item
					key={tool.metadata.id}
					onSelect={onRunPluginTool(tool.metadata.id)}
				>
					<Flex align="center" gap="2">
						<PlugConnected20Regular style={iconStyle} />
						{tool.metadata.name}
					</Flex>
				</DropdownMenu.Item>
			))}
		</>
	);
};

export const ToolMenu = (props: ToolMenuProps) => {
	if (props.variant === "submenu") {
		return (
			<DropdownMenu.Sub>
				<DropdownMenu.SubTrigger>
					<Trans i18nKey="topBar.menu.tool">Tools</Trans>
				</DropdownMenu.SubTrigger>
				<DropdownMenu.SubContent>
					<ToolMenuItems />
				</DropdownMenu.SubContent>
			</DropdownMenu.Sub>
		);
	}

	return (
		<DropdownMenu.Root>
			<Toolbar.Button asChild>
				<DropdownMenu.Trigger style={props.triggerStyle}>
					<Button
						variant="ghost"
						className="topMenuBarButton"
						style={props.buttonStyle}
					>
						<Trans i18nKey="topBar.menu.tool">Tools</Trans>
					</Button>
				</DropdownMenu.Trigger>
			</Toolbar.Button>
			<DropdownMenu.Content>
				<ToolMenuItems />
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	);
};
