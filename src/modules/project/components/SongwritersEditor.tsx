import {
	Add16Regular,
	ArrowLeft12Regular,
	ArrowRight12Regular,
	ChevronDown12Regular,
	Dismiss12Regular,
	List16Regular,
	ReOrder16Regular,
	Search16Regular,
	Sparkle16Regular,
} from "@fluentui/react-icons";
import {
	Button,
	DropdownMenu,
	Flex,
	IconButton,
	Popover,
	Text,
	TextField,
	Tooltip,
} from "@radix-ui/themes";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useImmerAtom } from "jotai-immer";
import {
	type ClipboardEvent,
	type DragEvent,
	type FC,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
	fetchGeniusSongwritersWithOptionsByQuery,
	fetchGeniusSongwritersWithOptionsBySongId,
	songwriterNameOptionsAtom,
} from "$/modules/genius/utils/fetchSongwriters";
import { geniusApiKeyAtom } from "$/modules/settings/states/index.ts";
import { geniusSearchDialogAtom } from "$/states/dialogs.ts";
import { lyricLinesAtom } from "$/states/main.ts";
import {
	parseDelimitedValues,
	reorderArray,
	SONGWRITERS_GUIDE_URL,
} from "../utils/metadata-helpers";
import styles from "./SongwritersEditor.module.css";

interface SongwritersEditorProps {
	variant?: "dialog" | "ribbon";
	isSidebar?: boolean;
	active?: boolean;
}

export const SongwritersEditor: FC<SongwritersEditorProps> = ({
	variant = "dialog",
	isSidebar = false,
	active = true,
}) => {
	const [lyricLines, setLyricLines] = useImmerAtom(lyricLinesAtom);
	const setGeniusSearchDialogOpen = useSetAtom(geniusSearchDialogAtom);
	const geniusApiKey = useAtomValue(geniusApiKeyAtom);
	const [songwriterNameOptions, setSongwriterNameOptions] = useAtom(
		songwriterNameOptionsAtom,
	);
	const { t } = useTranslation();

	const [songwriterInput, setSongwriterInput] = useState("");
	const [dragOverSongwriters, setDragOverSongwriters] = useState(false);
	const [editingSongwriterIndex, setEditingSongwriterIndex] = useState<
		number | null
	>(null);
	const [editingSongwriterValue, setEditingSongwriterValue] = useState("");
	const [draggedSongwriterIndex, setDraggedSongwriterIndex] = useState<
		number | null
	>(null);
	const [dragOverSongwriterIndex, setDragOverSongwriterIndex] = useState<
		number | null
	>(null);

	const songwriterInputRef = useRef<HTMLInputElement | null>(null);
	const prefetchedWritersKeyRef = useRef<string>("");

	const getSingleValue = useCallback(
		(key: string): string => {
			return lyricLines.metadata.find((m) => m.key === key)?.value[0] || "";
		},
		[lyricLines.metadata],
	);

	const songwriters =
		lyricLines.metadata.find((m) => m.key === "songwriter")?.value || [];
	const artists =
		lyricLines.metadata.find((m) => m.key === "artists")?.value || [];
	const songTitle = getSingleValue("musicName");
	const geniusSongIdMeta = getSingleValue("geniusSongId");

	const addSongwriters = useCallback(
		(newItems: string[]) => {
			if (newItems.length === 0) return;
			setLyricLines((prev) => {
				const existing = prev.metadata.find((m) => m.key === "songwriter");
				if (existing) {
					const existingSet = new Set(existing.value);
					for (const item of newItems) {
						if (!existingSet.has(item)) {
							existing.value.push(item);
							existingSet.add(item);
						}
					}
				} else {
					prev.metadata.push({
						key: "songwriter",
						value: Array.from(new Set(newItems)),
					});
				}
			});
		},
		[setLyricLines],
	);

	const removeSongwriter = useCallback(
		(index: number) => {
			setLyricLines((prev) => {
				const existing = prev.metadata.find((m) => m.key === "songwriter");
				if (existing) {
					existing.value.splice(index, 1);
					if (existing.value.length === 0) {
						const idx = prev.metadata.indexOf(existing);
						if (idx >= 0) prev.metadata.splice(idx, 1);
					}
				}
			});
		},
		[setLyricLines],
	);

	const updateSongwriter = useCallback(
		(index: number, newValue: string) => {
			setLyricLines((prev) => {
				const existing = prev.metadata.find((m) => m.key === "songwriter");
				if (existing && existing.value[index] !== undefined) {
					existing.value[index] = newValue;
				}
			});
		},
		[setLyricLines],
	);

	const reorderSongwriters = useCallback(
		(fromIndex: number, toIndex: number) => {
			setLyricLines((prev) => {
				const existing = prev.metadata.find((m) => m.key === "songwriter");
				if (existing) {
					existing.value = reorderArray(existing.value, fromIndex, toIndex);
				}
			});
		},
		[setLyricLines],
	);

	const startEditingSongwriter = useCallback(
		(index: number, currentName: string) => {
			setEditingSongwriterIndex(index);
			setEditingSongwriterValue(currentName);
		},
		[],
	);

	const commitEditingSongwriter = useCallback(() => {
		if (editingSongwriterIndex !== null) {
			const trimmed = editingSongwriterValue.trim();
			if (trimmed.length > 0) {
				updateSongwriter(editingSongwriterIndex, trimmed);
			}
			setEditingSongwriterIndex(null);
		}
	}, [editingSongwriterIndex, editingSongwriterValue, updateSongwriter]);

	const cancelEditingSongwriter = useCallback(() => {
		setEditingSongwriterIndex(null);
	}, []);

	const handleAddFromInput = useCallback(() => {
		const parts = parseDelimitedValues(songwriterInput);
		if (parts.length > 0) {
			addSongwriters(parts);
			setSongwriterInput("");
		}
	}, [songwriterInput, addSongwriters]);

	const handlePaste = useCallback(
		(e: ClipboardEvent<HTMLInputElement>) => {
			const text = e.clipboardData.getData("text");
			const parts = parseDelimitedValues(text);
			if (parts.length > 1) {
				e.preventDefault();
				addSongwriters(parts);
				setSongwriterInput("");
			}
		},
		[addSongwriters],
	);

	const handleContainerDragOver = (e: DragEvent) => {
		e.preventDefault();
		setDragOverSongwriters(true);
	};

	const handleContainerDragLeave = (e: DragEvent<HTMLElement>) => {
		if (!e.currentTarget.contains(e.relatedTarget as Node)) {
			setDragOverSongwriters(false);
		}
	};

	const handleContainerDrop = (e: DragEvent) => {
		e.preventDefault();
		setDragOverSongwriters(false);
		const text = e.dataTransfer.getData("text");
		if (text) {
			const parts = parseDelimitedValues(text);
			addSongwriters(parts);
		}
	};

	// Background prefetch of Genius alternate writer name variants
	useEffect(() => {
		if (!active || songwriters.length === 0) return;
		const missingOptions = songwriters.some(
			(name) => !(name in songwriterNameOptions),
		);
		if (!missingOptions) return;
		const query = [songTitle, ...artists].filter(Boolean).join(" ").trim();
		if (!geniusSongIdMeta && !query) return;
		const fetchKey = `${geniusSongIdMeta}|${query}|${songwriters.join(",")}`;
		if (prefetchedWritersKeyRef.current === fetchKey) return;
		prefetchedWritersKeyRef.current = fetchKey;

		let cancelled = false;
		const load = async () => {
			try {
				const numericId = Number(geniusSongIdMeta);
				const result =
					geniusSongIdMeta && Number.isFinite(numericId) && numericId > 0
						? await fetchGeniusSongwritersWithOptionsBySongId(numericId, {
								geniusApiKey,
								findRealNames: true,
							})
						: await fetchGeniusSongwritersWithOptionsByQuery(query, {
								geniusApiKey,
								findRealNames: true,
							});
				if (!cancelled && Object.keys(result.optionsByName).length > 0) {
					setSongwriterNameOptions((prev) => ({
						...prev,
						...result.optionsByName,
					}));
				}
			} catch {
				// Ignore background prefetch errors
			}
		};
		void load();
		return () => {
			cancelled = true;
		};
	}, [
		active,
		songwriters,
		songwriterNameOptions,
		setSongwriterNameOptions,
		songTitle,
		artists,
		geniusSongIdMeta,
		geniusApiKey,
	]);

	const renderPills = (compact: boolean) => {
		const seenCounts = new Map<string, number>();
		return songwriters.map((name, i) => {
			const occ = seenCounts.get(name) ?? 0;
			seenCounts.set(name, occ + 1);
			const pillKey = occ === 0 ? name : `${name}#${occ}`;
			const isEditing = editingSongwriterIndex === i;
			const isDragging = draggedSongwriterIndex === i;
			const isDragOver = dragOverSongwriterIndex === i;
			const pillClass = `${styles.tagPill} ${compact ? styles.tagPillCompact : ""}`;

			if (isEditing) {
				return (
					<span
						key={`edit-${pillKey}`}
						className={`${pillClass} ${styles.tagPillEditing}`}
						onClick={(e) => e.stopPropagation()}
					>
						<input
							type="text"
							className={styles.tagInlineInput}
							value={editingSongwriterValue}
							onChange={(e) => setEditingSongwriterValue(e.currentTarget.value)}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									commitEditingSongwriter();
								} else if (e.key === "Escape") {
									e.preventDefault();
									cancelEditingSongwriter();
								}
							}}
							onBlur={commitEditingSongwriter}
							autoFocus
						/>
					</span>
				);
			}

			return (
				<span
					key={pillKey}
					className={`${pillClass} ${styles.tagPillDraggable} ${
						isDragging ? styles.tagPillDragging : ""
					} ${isDragOver ? styles.tagPillDragOver : ""}`}
					draggable
					onDragStart={(e) => {
						e.dataTransfer.setData("text/plain", `${i}`);
						e.dataTransfer.effectAllowed = "move";
						setDraggedSongwriterIndex(i);
					}}
					onDragEnd={() => {
						setDraggedSongwriterIndex(null);
						setDragOverSongwriterIndex(null);
					}}
					onDragOver={(e) => {
						e.preventDefault();
						e.dataTransfer.dropEffect = "move";
						if (dragOverSongwriterIndex !== i) {
							setDragOverSongwriterIndex(i);
						}
					}}
					onDragLeave={() => {
						if (dragOverSongwriterIndex === i) {
							setDragOverSongwriterIndex(null);
						}
					}}
					onDrop={(e) => {
						e.preventDefault();
						e.stopPropagation();
						if (
							draggedSongwriterIndex !== null &&
							draggedSongwriterIndex !== i
						) {
							reorderSongwriters(draggedSongwriterIndex, i);
						}
						setDraggedSongwriterIndex(null);
						setDragOverSongwriterIndex(null);
					}}
					onClick={(e) => e.stopPropagation()}
					onDoubleClick={(e) => {
						e.stopPropagation();
						startEditingSongwriter(i, name);
					}}
				>
					{!compact && (
						<span
							className={styles.tagReorderHandle}
							title={t("metadataDialog.dragToReorder", "Drag to reorder")}
						>
							<ReOrder16Regular style={{ width: 12, height: 12 }} />
						</span>
					)}
					<span
						className={styles.tagText}
						title={t(
							"metadataDialog.doubleClickToEdit",
							"Double-click to edit {{name}}",
							{ name },
						)}
						onDoubleClick={(e) => {
							e.stopPropagation();
							startEditingSongwriter(i, name);
						}}
						style={{ cursor: "pointer" }}
					>
						{name}
					</span>
					{!compact && (
						<div className={styles.tagBtnGroup}>
							{(songwriterNameOptions[name]?.length ?? 0) > 1 && (
								<DropdownMenu.Root>
									<DropdownMenu.Trigger>
										<button
											type="button"
											className={styles.tagActionBtn}
											onClick={(e) => e.stopPropagation()}
											title={t(
												"metadataDialog.otherWriterNames",
												"Other name options",
											)}
											aria-label={t(
												"metadataDialog.otherWriterNames",
												"Other name options",
											)}
										>
											<ChevronDown12Regular />
										</button>
									</DropdownMenu.Trigger>
									<DropdownMenu.Content size="1" side="bottom" align="start">
										{songwriterNameOptions[name].map((opt) => (
											<DropdownMenu.Item
												key={opt}
												onClick={(e) => {
													e.stopPropagation();
													updateSongwriter(i, opt);
												}}
											>
												{opt === name ? `✓ ${opt}` : opt}
											</DropdownMenu.Item>
										))}
									</DropdownMenu.Content>
								</DropdownMenu.Root>
							)}
							<button
								type="button"
								className={styles.tagActionBtn}
								disabled={i === 0}
								onClick={(e) => {
									e.stopPropagation();
									reorderSongwriters(i, i - 1);
								}}
								title={t("metadataDialog.moveLeft", "Move left")}
								aria-label={t("metadataDialog.moveLeft", "Move left")}
							>
								<ArrowLeft12Regular />
							</button>
							<button
								type="button"
								className={styles.tagActionBtn}
								disabled={i === songwriters.length - 1}
								onClick={(e) => {
									e.stopPropagation();
									reorderSongwriters(i, i + 1);
								}}
								title={t("metadataDialog.moveRight", "Move right")}
								aria-label={t("metadataDialog.moveRight", "Move right")}
							>
								<ArrowRight12Regular />
							</button>
							<button
								type="button"
								className={styles.tagActionBtn}
								onClick={(e) => {
									e.stopPropagation();
									removeSongwriter(i);
								}}
								title={t("metadataDialog.removeSongwriter", "Remove {{name}}", {
									name,
								})}
								aria-label={`Remove ${name}`}
							>
								<Dismiss12Regular />
							</button>
						</div>
					)}
				</span>
			);
		});
	};

	const renderDialogCard = (compactSidebar = false) => (
		<div
			className={`${compactSidebar ? styles.sidebarCard : styles.card} ${
				dragOverSongwriters ? styles.dragOver : ""
			}`}
			onDragOver={handleContainerDragOver}
			onDragLeave={handleContainerDragLeave}
			onDrop={handleContainerDrop}
		>
			{!compactSidebar && (
				<div className={styles.header}>
					<span className={styles.title}>
						{t("metadataDialog.builtinOptions.songwriter", "Songwriters")}
					</span>
				</div>
			)}

			<div
				className={compactSidebar ? styles.sidebarPills : styles.tagsWrapper}
				onClick={() => songwriterInputRef.current?.focus()}
			>
				{renderPills(compactSidebar)}
				<input
					ref={songwriterInputRef}
					type="text"
					className={styles.tagInput}
					value={songwriterInput}
					onChange={(e) => setSongwriterInput(e.currentTarget.value)}
					onKeyDown={(e) => {
						if (e.key === "Enter" || e.key === ",") {
							e.preventDefault();
							handleAddFromInput();
						} else if (
							e.key === "Backspace" &&
							songwriterInput === "" &&
							songwriters.length > 0
						) {
							removeSongwriter(songwriters.length - 1);
						}
					}}
					onBlur={handleAddFromInput}
					onPaste={handlePaste}
					placeholder={
						songwriters.length === 0
							? t(
									"metadataDialog.addSongwriterPlaceholder",
									"Add songwriter...",
								)
							: "+ Add"
					}
				/>
			</div>

			<div className={styles.footer}>
				<Button
					type="button"
					size={compactSidebar ? "1" : "2"}
					variant="soft"
					onClick={() => setGeniusSearchDialogOpen(true)}
					style={{ cursor: "pointer" }}
				>
					<Sparkle16Regular />
					{t("metadataDialog.findSongwriters", "Find songwriters")}
				</Button>
				<a
					href={SONGWRITERS_GUIDE_URL}
					target="_blank"
					rel="noopener noreferrer"
					className={styles.guideLink}
				>
					{t("metadataDialog.songwritersGuide", "Open the songwriters guide")}
				</a>
			</div>
		</div>
	);

	if (variant === "dialog") {
		return renderDialogCard(false);
	}

	if (isSidebar) {
		return renderDialogCard(true);
	}

	return (
		<div
			className={`${styles.ribbonWrap} ${
				dragOverSongwriters ? styles.dragOver : ""
			}`}
			onDragOver={handleContainerDragOver}
			onDragLeave={handleContainerDragLeave}
			onDrop={handleContainerDrop}
		>
			<div className={styles.ribbonPillsRow}>
				{songwriters.length > 0 ? (
					renderPills(true)
				) : (
					<Text className={styles.ribbonEmpty}>
						{t("metadataDialog.noSongwriters", "No songwriters")}
					</Text>
				)}
			</div>

			<Flex gap="1" align="center" style={{ flexShrink: 0 }}>
				<Popover.Root>
					<Tooltip
						content={t("metadataDialog.addSongwriter", "Add songwriter")}
					>
						<Popover.Trigger>
							<IconButton
								type="button"
								size="1"
								variant="soft"
								color="gray"
								aria-label={t("metadataDialog.addSongwriter", "Add songwriter")}
								style={{ cursor: "pointer" }}
							>
								<Add16Regular />
							</IconButton>
						</Popover.Trigger>
					</Tooltip>
					<Popover.Content size="2" style={{ width: 320, maxWidth: "90vw" }}>
						<Flex direction="column" gap="2">
							<Text size="2" weight="bold">
								{t("metadataDialog.addSongwriter", "Add songwriter")}
							</Text>
							<TextField.Root
								ref={songwriterInputRef}
								autoFocus
								size="2"
								style={{ width: "100%" }}
								value={songwriterInput}
								onChange={(e) => setSongwriterInput(e.currentTarget.value)}
								onKeyDown={(e) => {
									if (e.key === "Enter" || e.key === ",") {
										e.preventDefault();
										handleAddFromInput();
									}
								}}
								onBlur={handleAddFromInput}
								onPaste={handlePaste}
								placeholder={t(
									"metadataDialog.addSongwriterRibbonPlaceholder",
									"Enter, comma, or paste...",
								)}
							/>
						</Flex>
					</Popover.Content>
				</Popover.Root>

				<Tooltip
					content={t("metadataDialog.findSongwriters", "Find songwriters")}
				>
					<IconButton
						type="button"
						size="1"
						variant="soft"
						onClick={() => setGeniusSearchDialogOpen(true)}
						aria-label={t("metadataDialog.findSongwriters", "Find songwriters")}
						style={{ cursor: "pointer" }}
					>
						<Search16Regular />
					</IconButton>
				</Tooltip>

				{songwriters.length > 0 && (
					<Popover.Root>
						<Tooltip
							content={`${t("metadataDialog.manageSongwriters", "All")} (${songwriters.length})`}
						>
							<Popover.Trigger>
								<IconButton
									type="button"
									size="1"
									variant="soft"
									color="gray"
									aria-label={`${t("metadataDialog.manageSongwriters", "All")} (${songwriters.length})`}
									style={{ cursor: "pointer" }}
								>
									<List16Regular />
								</IconButton>
							</Popover.Trigger>
						</Tooltip>
						<Popover.Content size="2" style={{ width: 460, maxWidth: "90vw" }}>
							{renderDialogCard(false)}
						</Popover.Content>
					</Popover.Root>
				)}
			</Flex>
		</div>
	);
};
