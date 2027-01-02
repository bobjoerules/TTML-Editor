import {
	ArrowRight16Regular,
	Bot24Regular,
	Code24Regular,
	Dismiss16Regular,
	Edit24Regular,
	Folder24Regular,
	Info24Regular,
	Keyboard12324Regular,
	PaintBrush24Regular,
	PersonCircle24Regular,
	PlugConnected24Regular,
	Search24Regular,
	Settings24Regular,
	Speaker224Regular,
} from "@fluentui/react-icons";
import {
	Badge,
	Box,
	Button,
	Dialog,
	Flex,
	Heading,
	IconButton,
	Tabs,
	Text,
	TextField,
} from "@radix-ui/themes";
import { useAtom, useSetAtom } from "jotai";
import {
	memo,
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { DiscordPresenceSettings } from "$/modules/discord-presence/DiscordPresenceSettings";
import {
	AppearanceEditorMode,
	appearanceEditorModeAtom,
} from "$/modules/settings/states";
import { settingsDialogAtom, settingsTabAtom } from "$/states/dialogs.ts";
import {
	filterSettings,
	type SettingSearchItem,
	type SettingsTabId,
} from "../searchIndex";
import { SettingsAboutTab } from "./about";
import { SettingsAccountTab } from "./account";
import { SettingsAiTab } from "./ai";
import { SettingsAppearanceTab } from "./appearance";
import { AudioSettingsTab } from "./audio";
import { SettingsBackupTab } from "./backup";
import { SettingsCommonTab } from "./common";
import { SettingsDevTab } from "./dev";
import { SettingsKeyBindingsDialog } from "./keybindings";
import styles from "./settings.module.css";
import { SettingsSpectrogramTab } from "./spectrogram";

interface TabSectionPill {
	id: string;
	label: string;
}

interface TabMeta {
	id: SettingsTabId;
	label: string;
	description: string;
	icon: ReactNode;
	group: "workspace" | "media" | "customize" | "system";
	desktopOnly?: boolean;
	pills?: TabSectionPill[];
}

function HighlightedText({ text, query }: { text: string; query: string }) {
	const terms = query
		.trim()
		.toLowerCase()
		.split(/\s+/)
		.filter((t) => t.length > 0);
	if (terms.length === 0) return <>{text}</>;

	const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
	const regex = new RegExp(`(${escaped.join("|")})`, "gi");
	const parts = text.split(regex);

	return (
		<>
			{parts.map((part, idx) => {
				const isMatch = terms.some(
					(term) => part.toLowerCase() === term.toLowerCase(),
				);
				return isMatch ? (
					<span key={`${idx}-${part}`} className={styles.searchHighlight}>
						{part}
					</span>
				) : (
					<span key={`${idx}-${part}`}>{part}</span>
				);
			})}
		</>
	);
}

const NavigationItem = ({
	value,
	icon,
	matchCount,
	onSelect,
	children,
}: {
	value: string;
	icon: ReactNode;
	matchCount?: number;
	onSelect?: () => void;
	children: ReactNode;
}) => (
	<Tabs.Trigger
		value={value}
		className={styles.navigationItem}
		onClick={onSelect}
	>
		{icon}
		<span
			style={{
				flex: 1,
				minWidth: 0,
				overflow: "hidden",
				textOverflow: "ellipsis",
				whiteSpace: "nowrap",
			}}
		>
			{children}
		</span>
		{typeof matchCount === "number" && matchCount > 0 && (
			<Badge
				size="1"
				color="blue"
				variant="solid"
				className={styles.navMatchBadge}
			>
				{matchCount}
			</Badge>
		)}
	</Tabs.Trigger>
);

export const SettingsDialog = memo(() => {
	const [settingsDialogOpen, setSettingsDialogOpen] =
		useAtom(settingsDialogAtom);
	const [activeTab, setActiveTab] = useAtom(settingsTabAtom);
	const setAppearanceMode = useSetAtom(appearanceEditorModeAtom);
	const [searchQuery, setSearchQuery] = useState("");
	const [searchTabFilter, setSearchTabFilter] = useState<string>("all");
	const [selectedResultIdx, setSelectedResultIdx] = useState(0);
	const searchInputRef = useRef<HTMLInputElement>(null);
	const scrollContainerRef = useRef<HTMLDivElement>(null);
	const highlightTimerRef = useRef<number | null>(null);
	const { t } = useTranslation();
	const isDesktop = Boolean(import.meta.env.TAURI_ENV_PLATFORM);

	const displayedTab = (
		activeTab === "assistant" ? "ai" : activeTab
	) as SettingsTabId;

	const tabs: TabMeta[] = useMemo(
		() => [
			{
				id: "common",
				label: t("settingsDialog.tab.common", "General"),
				description: t(
					"settingsDialog.page.commonDesc",
					"Interface language, display scaling, workflow mode, and TTML checklist options.",
				),
				icon: <Settings24Regular />,
				group: "workspace",
				pills: [
					{
						id: "general-interface",
						label: t("settings.group.interface", "Interface & Workspace"),
					},
					{
						id: "general-checklist",
						label: t("settings.group.checklist", "TTML Checklist"),
					},
				],
			},
			{
				id: "editor",
				label: t("settingsDialog.tab.editor", "Editor & Sync"),
				description: t(
					"settingsDialog.page.editorDesc",
					"Line display, timing offsets, smart sync rules, and visual playback cues.",
				),
				icon: <Edit24Regular />,
				group: "workspace",
				pills: [
					{
						id: "editor-display",
						label: t("settings.group.editorDisplay", "Editing & Display"),
					},
					{
						id: "editor-syncing",
						label: t("settings.group.timing", "Syncing Mechanics"),
					},
					{
						id: "editor-cues",
						label: t("settings.group.visualCues", "Visual Cues & Navigation"),
					},
				],
			},
			{
				id: "keybinding",
				label: t("settingsDialog.tab.keybindings", "Keybindings"),
				description: t(
					"settingsDialog.page.keybindingsDesc",
					"Trigger timing and interactive keyboard shortcut mapping.",
				),
				icon: <Keyboard12324Regular />,
				group: "workspace",
				pills: [
					{
						id: "keybinding-input",
						label: t("settings.group.keybindingInput", "Input Timing"),
					},
					{
						id: "keybinding-map",
						label: t(
							"settings.group.keybindingMap",
							"Keyboard Map & Shortcuts",
						),
					},
				],
			},
			{
				id: "audio",
				label: t("settingsDialog.tab.audio", "Audio"),
				description: t(
					"settingsDialog.page.audioDesc",
					"Playback volume, speed, latency calibration, 10-band EQ, MP3 conversion, and spectrogram.",
				),
				icon: <Speaker224Regular />,
				group: "media",
				pills: [
					{
						id: "audio-playback",
						label: t("settings.group.playback", "Playback & Calibration"),
					},
					{
						id: "audio-equalizer",
						label: t("settings.group.equalizer", "Equalizer"),
					},
					{
						id: "audio-spectrogram",
						label: t("settings.group.spectrogram", "Spectrogram"),
					},
				],
			},
			{
				id: "files",
				label: t("settingsDialog.tab.files", "Files & Storage"),
				description: t(
					"settingsDialog.page.filesDesc",
					"Import text cleanup, autosave snapshots, cloud media downloads, and full backups.",
				),
				icon: <Folder24Regular />,
				group: "media",
				pills: [
					{
						id: "files-import",
						label: t("settings.group.import", "Import & Export"),
					},
					{
						id: "files-autosave",
						label: t("settings.group.autosave", "Auto Save"),
					},
					{
						id: "files-media",
						label: t("settings.group.cloud", "Cloud & Media Downloads"),
					},
					{
						id: "files-backup",
						label: t("settings.group.backup", "Backup & Restore"),
					},
				],
			},
			{
				id: "account",
				label: t("settingsDialog.tab.account", "Account & Cloud"),
				description: t(
					"settingsDialog.page.accountDesc",
					"Manage your cloud profile, synced library, and contributor statistics.",
				),
				icon: <PersonCircle24Regular />,
				group: "media",
			},
			{
				id: "appearance",
				label: t("settingsDialog.tab.appearance", "Appearance"),
				description: t(
					"settingsDialog.page.appearanceDesc",
					"Themes, visual effects, accent colors, wallpapers, typography, and layout.",
				),
				icon: <PaintBrush24Regular />,
				group: "customize",
				pills: [
					{
						id: "appearance-presets",
						label: t("settings.appearance.presets.title", "Presets & Effects"),
					},
					{
						id: "appearance-theme",
						label: t("settings.appearance.theme", "Theme & Accent"),
					},
					{
						id: "appearance-background",
						label: t("settings.appearance.background", "Background"),
					},
					{
						id: "appearance-fonts",
						label: t("settings.appearance.font", "Fonts"),
					},
				],
			},
			{
				id: "ai",
				label: t("settingsDialog.tab.ai", "AI Checker"),
				description: t(
					"settingsDialog.page.aiDesc",
					"Configure any OpenAI-compatible provider for AI reviews and proofreading.",
				),
				icon: <Bot24Regular />,
				group: "customize",
			},
			{
				id: "discord",
				label: t("settingsDialog.tab.discord", "Discord RPC"),
				description: t(
					"settingsDialog.page.discordDesc",
					"Manage how the tool publishes your editing activity and playback progress to Discord.",
				),
				icon: <PlugConnected24Regular />,
				group: "customize",
				desktopOnly: true,
			},
			{
				id: "dev",
				label: t("settingsDialog.tab.dev", "Developer"),
				description: t(
					"settingsDialog.page.devDesc",
					"Preview performance overlays, WASM community plugins, and build diagnostics.",
				),
				icon: <Code24Regular />,
				group: "system",
			},
			{
				id: "about",
				label: t("common.about", "About"),
				description: t(
					"aboutModal.description",
					"A TTML lyric and timing editor designed for the Apple Music-like lyrics ecosystem",
				),
				icon: <Info24Regular />,
				group: "system",
			},
		],
		[t],
	);

	const visibleTabs = useMemo(
		() => tabs.filter((tab) => !tab.desktopOnly || isDesktop),
		[tabs, isDesktop],
	);

	const tabMap = useMemo(() => {
		const map = new Map<SettingsTabId, TabMeta>();
		for (const tab of tabs) {
			map.set(tab.id, tab);
		}
		return map;
	}, [tabs]);

	const activeTabMeta = tabMap.get(displayedTab) ?? visibleTabs[0];

	const searchResults = useMemo(
		() =>
			filterSettings(searchQuery, {
				includeDesktopOnly: isDesktop,
			}),
		[searchQuery, isDesktop],
	);

	const filteredSearchResults = useMemo(() => {
		if (searchTabFilter === "all") return searchResults;
		return searchResults.filter((item) => item.tab === searchTabFilter);
	}, [searchResults, searchTabFilter]);

	const tabMatchCounts = useMemo(() => {
		const counts: Record<string, number> = {};
		if (!searchQuery.trim()) return counts;
		for (const item of searchResults) {
			counts[item.tab] = (counts[item.tab] || 0) + 1;
		}
		return counts;
	}, [searchResults, searchQuery]);

	const searchResultTabPills = useMemo(() => {
		const seen = new Map<SettingsTabId, { tabName: string; count: number }>();
		for (const item of searchResults) {
			const prev = seen.get(item.tab);
			if (prev) prev.count += 1;
			else seen.set(item.tab, { tabName: item.tabName, count: 1 });
		}
		return Array.from(seen.entries());
	}, [searchResults]);

	useEffect(() => {
		if (searchTabFilter !== "all" && !tabMatchCounts[searchTabFilter]) {
			setSearchTabFilter("all");
			setSelectedResultIdx(0);
		}
	}, [tabMatchCounts, searchTabFilter]);

	const highlightElement = useCallback((el: HTMLElement) => {
		const container = scrollContainerRef.current;
		if (!container) return;
		container
			.querySelectorAll("[data-setting-highlight='true']")
			.forEach((node) => {
				node.removeAttribute("data-setting-highlight");
			});
		el.scrollIntoView({ behavior: "smooth", block: "center" });
		el.setAttribute("data-setting-highlight", "true");
		if (highlightTimerRef.current) {
			window.clearTimeout(highlightTimerRef.current);
		}
		highlightTimerRef.current = window.setTimeout(() => {
			el.removeAttribute("data-setting-highlight");
		}, 2400);
	}, []);

	const scrollToTarget = useCallback(
		(settingId?: string, sectionId?: string) => {
			window.requestAnimationFrame(() => {
				window.setTimeout(() => {
					const container = scrollContainerRef.current;
					if (!container) return;
					const selectorId = settingId ?? sectionId;
					if (!selectorId) {
						container.scrollTo({ top: 0, behavior: "smooth" });
						return;
					}
					const escaped = CSS.escape(selectorId);
					const target =
						(container.querySelector(
							`[data-setting-id="${escaped}"]`,
						) as HTMLElement | null) ||
						(sectionId
							? (container.querySelector(
									`[data-section-id="${CSS.escape(sectionId)}"]`,
								) as HTMLElement | null)
							: null);
					if (target) {
						highlightElement(target);
					}
				}, 70);
			});
		},
		[highlightElement],
	);

	const jumpToSetting = useCallback(
		(item: SettingSearchItem) => {
			if (item.tab === "appearance" && item.advancedAppearance) {
				setAppearanceMode(AppearanceEditorMode.Advanced);
			}
			setActiveTab(item.tab);
			setSearchQuery("");
			setSearchTabFilter("all");
			scrollToTarget(item.id, item.sectionId);
		},
		[setActiveTab, setAppearanceMode, scrollToTarget],
	);

	const scrollToSection = useCallback((sectionId: string) => {
		const container = scrollContainerRef.current;
		if (!container) return;
		const el = container.querySelector(
			`[data-section-id="${CSS.escape(sectionId)}"]`,
		) as HTMLElement | null;
		if (el) {
			el.scrollIntoView({ behavior: "smooth", block: "start" });
		}
	}, []);

	// Reset search state on dialog close
	useEffect(() => {
		if (!settingsDialogOpen) {
			setSearchQuery("");
			setSearchTabFilter("all");
		}
	}, [settingsDialogOpen]);

	useEffect(() => {
		return () => {
			if (highlightTimerRef.current) {
				window.clearTimeout(highlightTimerRef.current);
			}
		};
	}, []);

	// Reset scroll to top on tab switch (when not jumping to a specific target)
	const handleTabChange = useCallback(
		(val: string) => {
			const nextTab = val as SettingsTabId;
			if (searchQuery.trim()) {
				const firstInTab = searchResults.find((item) => item.tab === nextTab);
				if (firstInTab) {
					jumpToSetting(firstInTab);
					return;
				}
				setSearchQuery("");
				setSearchTabFilter("all");
			}
			setActiveTab(nextTab);
			scrollContainerRef.current?.scrollTo({ top: 0 });
		},
		[searchQuery, searchResults, jumpToSetting, setActiveTab],
	);

	// Global keyboard shortcuts inside Settings dialog
	useEffect(() => {
		if (!settingsDialogOpen) return;
		const handleKeyDown = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f") {
				e.preventDefault();
				searchInputRef.current?.focus();
				searchInputRef.current?.select();
				return;
			}
			if (searchQuery.trim()) {
				if (e.key === "Escape") {
					e.preventDefault();
					setSearchQuery("");
					setSearchTabFilter("all");
				} else if (e.key === "ArrowDown" && filteredSearchResults.length > 0) {
					e.preventDefault();
					setSelectedResultIdx(
						(prev) => (prev + 1) % filteredSearchResults.length,
					);
				} else if (e.key === "ArrowUp" && filteredSearchResults.length > 0) {
					e.preventDefault();
					setSelectedResultIdx(
						(prev) =>
							(prev - 1 + filteredSearchResults.length) %
							filteredSearchResults.length,
					);
				} else if (
					e.key === "Enter" &&
					document.activeElement === searchInputRef.current &&
					filteredSearchResults[selectedResultIdx]
				) {
					e.preventDefault();
					jumpToSetting(filteredSearchResults[selectedResultIdx]);
				}
			}
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [
		settingsDialogOpen,
		searchQuery,
		filteredSearchResults,
		selectedResultIdx,
		jumpToSetting,
	]);

	const groupedSidebarTabs = useMemo(
		() => [
			{
				key: "workspace",
				label: t("settingsDialog.group.workspace", "Workspace"),
				items: visibleTabs.filter((item) => item.group === "workspace"),
			},
			{
				key: "media",
				label: t("settingsDialog.group.media", "Media & Data"),
				items: visibleTabs.filter((item) => item.group === "media"),
			},
			{
				key: "customize",
				label: t("settingsDialog.group.customize", "Customize & AI"),
				items: visibleTabs.filter((item) => item.group === "customize"),
			},
			{
				key: "system",
				label: t("settingsDialog.group.system", "System"),
				items: visibleTabs.filter((item) => item.group === "system"),
			},
		],
		[visibleTabs, t],
	);

	const isSearching = searchQuery.trim().length > 0;

	return (
		<Dialog.Root open={settingsDialogOpen} onOpenChange={setSettingsDialogOpen}>
			<Dialog.Content maxWidth="1200px" className={styles.dialogContent}>
				<Tabs.Root
					value={displayedTab}
					onValueChange={handleTabChange}
					orientation="vertical"
					className={styles.settingsLayout}
				>
					<aside className={styles.sidebar}>
						<div className={styles.sidebarHeader}>
							<Dialog.Title className={styles.sidebarTitle}>
								{t("settingsDialog.title", "Preferences")}
							</Dialog.Title>
						</div>

						<Box className={styles.searchBoxWrapper}>
							<TextField.Root
								ref={searchInputRef}
								size="2"
								placeholder={t(
									"settingsDialog.searchPlaceholder",
									"Search settings...",
								)}
								value={searchQuery}
								onChange={(e) => {
									setSearchQuery(e.target.value);
									setSelectedResultIdx(0);
								}}
								className={styles.searchField}
							>
								<TextField.Slot>
									<Search24Regular
										style={{ width: 15, height: 15, opacity: 0.7 }}
									/>
								</TextField.Slot>
								<TextField.Slot>
									{searchQuery ? (
										<IconButton
											size="1"
											variant="ghost"
											color="gray"
											onClick={() => {
												setSearchQuery("");
												setSearchTabFilter("all");
												searchInputRef.current?.focus();
											}}
											style={{ cursor: "pointer" }}
											aria-label="Clear search"
										>
											<Dismiss16Regular />
										</IconButton>
									) : (
										<span className={styles.kbdHint}>⌘F</span>
									)}
								</TextField.Slot>
							</TextField.Root>
						</Box>

						<Tabs.List className={styles.navigation}>
							{groupedSidebarTabs.map((group) => (
								<Box key={group.key}>
									<div className={styles.navGroupLabel}>{group.label}</div>
									<Flex direction="column" gap="1">
										{group.items.map((tab) => (
											<NavigationItem
												key={tab.id}
												value={tab.id}
												icon={tab.icon}
												matchCount={tabMatchCounts[tab.id]}
												onSelect={() => handleTabChange(tab.id)}
											>
												{tab.label}
											</NavigationItem>
										))}
									</Flex>
								</Box>
							))}
						</Tabs.List>
					</aside>

					<main className={styles.contentPane}>
						<div className={styles.stickyHeader}>
							<div className={styles.headerTopRow}>
								<div className={styles.headerTitleGroup}>
									<div className={styles.headerIconBox}>
										{isSearching ? <Search24Regular /> : activeTabMeta.icon}
									</div>
									<Box style={{ minWidth: 0 }}>
										<Heading size="5" className={styles.pageTitle}>
											{isSearching
												? t("settingsDialog.searchResults", "Search Results")
												: activeTabMeta.label}
										</Heading>
										<div className={styles.pageSubtitle}>
											{isSearching
												? searchResults.length > 0
													? t(
															"settingsDialog.foundResults",
															'Found {count} setting(s) matching "{query}"',
															{
																count: searchResults.length,
																query: searchQuery,
															},
														)
													: t(
															"settingsDialog.noResults",
															'No settings match "{query}"',
															{
																query: searchQuery,
															},
														)
												: activeTabMeta.description}
										</div>
									</Box>
								</div>

								<Dialog.Close>
									<IconButton
										size="2"
										variant="ghost"
										color="gray"
										className={styles.closeButton}
										aria-label={t("common.close", "Close")}
									>
										<Dismiss16Regular />
									</IconButton>
								</Dialog.Close>
							</div>

							{isSearching && searchResults.length > 0 && (
								<Flex align="center" justify="between" gap="3" wrap="wrap">
									<div className={styles.pillRow}>
										<button
											type="button"
											className={`${styles.sectionPill} ${
												searchTabFilter === "all"
													? styles.sectionPillActive
													: ""
											}`}
											onClick={() => {
												setSearchTabFilter("all");
												setSelectedResultIdx(0);
											}}
										>
											{t("common.all", "All")} ({searchResults.length})
										</button>
										{searchResultTabPills.map(([tabId, info]) => (
											<button
												key={tabId}
												type="button"
												className={`${styles.sectionPill} ${
													searchTabFilter === tabId
														? styles.sectionPillActive
														: ""
												}`}
												onClick={() => {
													setSearchTabFilter(tabId);
													setSelectedResultIdx(0);
												}}
											>
												{info.tabName} ({info.count})
											</button>
										))}
									</div>
									<div className={styles.kbdLegend}>
										<span>↑ ↓ Select</span>
										<span>↵ Open</span>
										<span>Esc Clear</span>
									</div>
								</Flex>
							)}

							{!isSearching &&
								activeTabMeta.pills &&
								activeTabMeta.pills.length > 0 && (
									<div className={styles.pillRow}>
										{activeTabMeta.pills.map((pill) => (
											<button
												key={pill.id}
												type="button"
												className={styles.sectionPill}
												onClick={() => scrollToSection(pill.id)}
											>
												{pill.label}
											</button>
										))}
									</div>
								)}
						</div>

						<div ref={scrollContainerRef} className={styles.scrollArea}>
							{isSearching ? (
								<Flex direction="column" gap="3" className={styles.page}>
									{filteredSearchResults.length > 0 ? (
										<div className={styles.searchResultsList}>
											{filteredSearchResults.map((item, idx) => {
												const meta = tabMap.get(item.tab);
												const isActive = idx === selectedResultIdx;
												return (
													<button
														key={item.id}
														type="button"
														className={`${styles.searchResultCard} ${
															isActive ? styles.searchResultCardActive : ""
														}`}
														onMouseEnter={() => setSelectedResultIdx(idx)}
														onClick={() => jumpToSetting(item)}
													>
														<div className={styles.searchResultLeft}>
															<div className={styles.searchResultIcon}>
																{meta?.icon ?? <Settings24Regular />}
															</div>
															<Box style={{ minWidth: 0 }}>
																<div className={styles.searchResultTitle}>
																	<HighlightedText
																		text={item.title}
																		query={searchQuery}
																	/>
																</div>
																{item.description && (
																	<div className={styles.searchResultDesc}>
																		<HighlightedText
																			text={item.description}
																			query={searchQuery}
																		/>
																	</div>
																)}
															</Box>
														</div>
														<div className={styles.searchResultMeta}>
															<Badge size="1" variant="soft" color="gray">
																{item.tabName} › {item.section}
															</Badge>
															<ArrowRight16Regular
																style={{
																	color: isActive
																		? "var(--accent-11)"
																		: "var(--gray-9)",
																	flexShrink: 0,
																}}
															/>
														</div>
													</button>
												);
											})}
										</div>
									) : (
										<div className={styles.searchEmptyState}>
											<Search24Regular
												style={{
													width: 28,
													height: 28,
													color: "var(--gray-8)",
												}}
											/>
											<Text size="3" weight="bold">
												{t(
													"settingsDialog.noResultsTitle",
													"No matching settings found",
												)}
											</Text>
											<Text size="2" color="gray">
												{t(
													"settingsDialog.noResultsHelp",
													"Try searching with terms like 'offset', 'theme', 'equalizer', 'autosave', 'ollama', 'winter', or 'shortcut'.",
												)}
											</Text>
											<Button
												size="2"
												variant="soft"
												onClick={() => {
													setSearchQuery("");
													setSearchTabFilter("all");
												}}
											>
												{t("settingsDialog.clearSearch", "Clear search")}
											</Button>
										</div>
									)}
								</Flex>
							) : (
								<Box className={styles.page}>
									<Tabs.Content value="common" className={styles.tabContent}>
										<SettingsCommonTab section="general" />
									</Tabs.Content>
									<Tabs.Content value="editor" className={styles.tabContent}>
										<SettingsCommonTab section="editor" />
									</Tabs.Content>
									<Tabs.Content
										value="keybinding"
										className={styles.tabContent}
									>
										<SettingsKeyBindingsDialog />
									</Tabs.Content>
									<Tabs.Content value="audio" className={styles.tabContent}>
										<Flex direction="column" gap="4">
											<SettingsCommonTab section="audio" />
											<AudioSettingsTab />
											<SettingsSpectrogramTab />
										</Flex>
									</Tabs.Content>
									<Tabs.Content value="files" className={styles.tabContent}>
										<Flex direction="column" gap="4">
											<SettingsCommonTab section="files" />
											<SettingsBackupTab />
										</Flex>
									</Tabs.Content>
									<Tabs.Content value="account" className={styles.tabContent}>
										<SettingsAccountTab />
									</Tabs.Content>
									<Tabs.Content
										value="appearance"
										className={styles.tabContent}
									>
										<SettingsAppearanceTab />
									</Tabs.Content>
									<Tabs.Content value="ai" className={styles.tabContent}>
										<SettingsAiTab />
									</Tabs.Content>
									{isDesktop && (
										<Tabs.Content value="discord" className={styles.tabContent}>
											<DiscordPresenceSettings />
										</Tabs.Content>
									)}
									<Tabs.Content value="dev" className={styles.tabContent}>
										<SettingsDevTab />
									</Tabs.Content>
									<Tabs.Content value="about" className={styles.tabContent}>
										<SettingsAboutTab />
									</Tabs.Content>
								</Box>
							)}
						</div>
					</main>
				</Tabs.Root>
			</Dialog.Content>
		</Dialog.Root>
	);
});
