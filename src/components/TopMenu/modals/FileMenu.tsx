import { Button, DropdownMenu, Flex } from "@radix-ui/themes";
import {
	Broom20Regular,
	Clipboard20Regular,
	ClipboardPaste20Regular,
	CloudArrowDown20Regular,
	CloudArrowUp20Regular,
	DocumentAdd20Regular,
	FolderOpen20Regular,
	History20Regular,
	Save20Regular,
	Tag20Regular,
	WindowNew20Regular,
} from "@fluentui/react-icons";
import { Toolbar } from "radix-ui";
import type { CSSProperties } from "react";
import { Trans } from "react-i18next";
import { ImportExportLyric } from "$/modules/project/modals/ImportExportLyric";
import { formatKeyBindings } from "$/utils/keybindings";
import { useTopMenuActions } from "../useTopMenuActions";

type FileMenuProps = {
	variant: "toolbar" | "submenu";
	buttonStyle?: CSSProperties;
};

const FileMenuItems = () => {
	const menu = useTopMenuActions();

	const getShortcut = (key: string[] | undefined) =>
		key ? formatKeyBindings(key) : undefined;

	const iconStyle: CSSProperties = { width: 15, height: 15, flexShrink: 0 };

	return (
		<>
			<DropdownMenu.Item
				onSelect={menu.onNewFile}
				shortcut={getShortcut(menu.newFileKey)}
			>
				<Flex align="center" gap="2">
					<DocumentAdd20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.newLyric">New lyrics</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item
				onSelect={menu.onNewWindow}
				shortcut={getShortcut(menu.newWindowKey)}
			>
				<Flex align="center" gap="2">
					<WindowNew20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.newWindow">New window</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item
				onSelect={menu.onOpenFile}
				shortcut={getShortcut(menu.openFileKey)}
			>
				<Flex align="center" gap="2">
					<FolderOpen20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.openLyric">Open lyrics</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={menu.onOpenFileFromClipboard}>
				<Flex align="center" gap="2">
					<ClipboardPaste20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.openFromClipboard">
						Open TTML from clipboard
					</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item
				onSelect={menu.onSaveFile}
				shortcut={getShortcut(menu.saveFileKey)}
			>
				<Flex align="center" gap="2">
					<Save20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.saveLyric">Save lyrics</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={menu.onSaveCleanFile}>
				<Flex align="center" gap="2">
					<Broom20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.saveCleanLyric">Save clean version…</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item onSelect={menu.onOpenFromCloud}>
				<Flex align="center" gap="2">
					<CloudArrowDown20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.openFromCloud">Open from Cloud...</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={menu.onSaveToCloud}>
				<Flex align="center" gap="2">
					<CloudArrowUp20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.saveToCloud">Save to Cloud...</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item onSelect={menu.onOpenHistoryRestore}>
				<Flex align="center" gap="2">
					<History20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.restoreFromHistory">
						Auto-Saves…
					</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item onSelect={menu.onSaveFileToClipboard}>
				<Flex align="center" gap="2">
					<Clipboard20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.saveLyricToClipboard">
						Save TTML to clipboard
					</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={menu.onSaveCleanFileToClipboard}>
				<Flex align="center" gap="2">
					<Broom20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.saveCleanLyricToClipboard">
						Save clean TTML to clipboard
					</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item onSelect={menu.onOpenMetadataEditor}>
				<Flex align="center" gap="2">
					<Tag20Regular style={iconStyle} />
					<Trans i18nKey="metadataDialog.title">Metadata Editor</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<ImportExportLyric />
		</>
	);
};

export const FileMenu = (props: FileMenuProps) => {
	if (props.variant === "submenu") {
		return (
			<DropdownMenu.Sub>
				<DropdownMenu.SubTrigger>
					<Trans i18nKey="topBar.menu.file">File</Trans>
				</DropdownMenu.SubTrigger>
				<DropdownMenu.SubContent>
					<FileMenuItems />
				</DropdownMenu.SubContent>
			</DropdownMenu.Sub>
		);
	}

	return (
		<DropdownMenu.Root>
			<Toolbar.Button asChild>
				<DropdownMenu.Trigger>
					<Button
						variant="ghost"
						className="topMenuBarButton"
						style={props.buttonStyle}
					>
						<Trans i18nKey="topBar.menu.file">File</Trans>
					</Button>
				</DropdownMenu.Trigger>
			</Toolbar.Button>
			<DropdownMenu.Content>
				<FileMenuItems />
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	);
};
