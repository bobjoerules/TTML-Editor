import {
	ArrowAutofitWidth20Regular,
	ArrowRedo20Regular,
	ArrowSwap20Regular,
	ArrowUndo20Regular,
	Clock20Regular,
	Delete20Regular,
	Edit20Regular,
	Search20Regular,
	SelectAllOff20Regular,
	SelectAllOn20Regular,
	Settings20Regular,
	Tag20Regular,
	TextAsterisk20Regular,
} from "@fluentui/react-icons";
import { Button, DropdownMenu, Flex } from "@radix-ui/themes";
import { Toolbar } from "radix-ui";
import type { CSSProperties } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatKeyBindings } from "$/utils/keybindings";
import { useTopMenuActions } from "../useTopMenuActions";

type EditMenuProps = {
	variant: "toolbar" | "submenu";
	triggerStyle?: CSSProperties;
	buttonStyle?: CSSProperties;
};

const EditMenuItems = () => {
	const { t } = useTranslation();
	const menu = useTopMenuActions();

	const getShortcut = (key: string[] | undefined) =>
		key ? formatKeyBindings(key) : undefined;

	const iconStyle: CSSProperties = { width: 15, height: 15, flexShrink: 0 };

	return (
		<>
			<DropdownMenu.Item
				onSelect={menu.onUndo}
				shortcut={getShortcut(menu.undoKey)}
			>
				<Flex align="center" gap="2">
					<ArrowUndo20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.undo">Undo</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item
				onSelect={menu.onRedo}
				shortcut={getShortcut(menu.redoKey)}
			>
				<Flex align="center" gap="2">
					<ArrowRedo20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.redo">Redo</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item
				onSelect={menu.onOpenFind}
				shortcut={getShortcut(menu.findKey)}
			>
				<Flex align="center" gap="2">
					<Search20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.find">Find...</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item
				onSelect={menu.onOpenReplace}
				shortcut={getShortcut(menu.replaceKey)}
			>
				<Flex align="center" gap="2">
					<Edit20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.replace">Replace...</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item
				onSelect={menu.onSelectAll}
				shortcut={getShortcut(menu.selectAllLinesKey)}
			>
				<Flex align="center" gap="2">
					<SelectAllOn20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.selectAllLines">Select all lines</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item
				onSelect={menu.onUnselectAll}
				shortcut={getShortcut(menu.selectAllLinesKey)}
			>
				<Flex align="center" gap="2">
					<SelectAllOff20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.unselectAllLines">Deselect all lines</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={menu.onSelectInverted}>
				<Flex align="center" gap="2">
					<ArrowSwap20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.invertSelectAllLines">
						Invert line selections
					</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item
				onSelect={menu.onSelectWordsOfMatchedSelection}
				shortcut={getShortcut(menu.selectWordsOfMatchedSelectionKey)}
			>
				<Flex align="center" gap="2">
					<TextAsterisk20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.selectWordsOfMatchedSelection">
						Select words matching selection
					</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item onSelect={menu.onDeleteSelection}>
				<Flex align="center" gap="2">
					<Delete20Regular style={iconStyle} />
					<Trans i18nKey="contextMenu.deleteWords">Delete Selected Words</Trans>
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
			<DropdownMenu.Item onSelect={menu.onOpenMetadataEditor}>
				<Flex align="center" gap="2">
					<Tag20Regular style={iconStyle} />
					<Trans i18nKey="topBar.menu.editMetadata">Edit lyrics metadata…</Trans>
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item onSelect={menu.onOpenSettings}>
				<Flex align="center" gap="2">
					<Settings20Regular style={iconStyle} />
					<Trans i18nKey="settingsDialog.title">Settings</Trans>
				</Flex>
			</DropdownMenu.Item>
		</>
	);
};

export const EditMenu = (props: EditMenuProps) => {
	if (props.variant === "submenu") {
		return (
			<DropdownMenu.Sub>
				<DropdownMenu.SubTrigger>
					<Trans i18nKey="topBar.menu.edit">Edit</Trans>
				</DropdownMenu.SubTrigger>
				<DropdownMenu.SubContent>
					<EditMenuItems />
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
						<Trans i18nKey="topBar.menu.edit">Edit</Trans>
					</Button>
				</DropdownMenu.Trigger>
			</Toolbar.Button>
			<DropdownMenu.Content>
				<EditMenuItems />
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	);
};
