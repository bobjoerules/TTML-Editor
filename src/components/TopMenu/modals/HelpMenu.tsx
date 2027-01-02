import {
	BookOpen20Regular,
	Code20Regular,
	DocumentBulletList20Regular,
	Globe20Regular,
	Laptop20Regular,
	Sparkle20Regular,
} from "@fluentui/react-icons";
import { Button, DropdownMenu, Flex } from "@radix-ui/themes";
import { useSetAtom } from "jotai";
import { Toolbar } from "radix-ui";
import type { CSSProperties } from "react";
import { Trans, useTranslation } from "react-i18next";
import {
	guideExportedAtom,
	guidePanelOpenAtom,
	guideStepAtom,
	guideWelcomeOpenAtom,
} from "$/modules/onboarding/states";
import { changelogDialogAtom, whatsNewDialogAtom } from "$/states/dialogs.ts";
import { useTopMenuActions } from "../useTopMenuActions";

type HelpMenuProps = {
	variant: "toolbar" | "submenu";
	buttonStyle?: CSSProperties;
};

const isWebsite =
	!import.meta.env.TAURI_ENV_PLATFORM &&
	!(
		typeof window !== "undefined" &&
		(window as unknown as { __TAURI__?: unknown }).__TAURI__
	);

const HelpMenuItems = () => {
	const { t } = useTranslation();
	const menu = useTopMenuActions();
	const setChangelogOpen = useSetAtom(changelogDialogAtom);
	const setWhatsNewOpen = useSetAtom(whatsNewDialogAtom);
	const setGuideWelcomeOpen = useSetAtom(guideWelcomeOpenAtom);
	const setGuidePanelOpen = useSetAtom(guidePanelOpenAtom);
	const setGuideStep = useSetAtom(guideStepAtom);
	const setGuideExported = useSetAtom(guideExportedAtom);

	const iconStyle: CSSProperties = { width: 15, height: 15, flexShrink: 0 };

	return (
		<>
			<DropdownMenu.Item
				onSelect={() => {
					setGuideWelcomeOpen(false);
					setGuideExported(false);
					setGuideStep(0);
					setGuidePanelOpen(true);
				}}
			>
				<Flex align="center" gap="2">
					<BookOpen20Regular style={iconStyle} />
					{t("beginnerGuide.menu", "Start Guide")}
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={menu.onOpenGitHub}>
				<Flex align="center" gap="2">
					<Code20Regular style={iconStyle} />
					GitHub
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={menu.onOpenWiki}>
				<Flex align="center" gap="2">
					<Globe20Regular style={iconStyle} />
					{t("topBar.menu.helpDoc", "SpicyLyrics Guides")}
				</Flex>
			</DropdownMenu.Item>
			{isWebsite && (
				<DropdownMenu.Item
					onSelect={() =>
						window.open(
							"https://github.com/bobjoerules/TTML-Editor/releases/latest",
							"_blank",
							"noopener,noreferrer",
						)
					}
				>
					<Flex align="center" gap="2">
						<Laptop20Regular style={iconStyle} />
						{t("topBar.menu.downloadApp", "Download Desktop App")}
					</Flex>
				</DropdownMenu.Item>
			)}
			<DropdownMenu.Separator />
			<DropdownMenu.Item onSelect={() => setWhatsNewOpen(true)}>
				<Flex align="center" gap="2">
					<Sparkle20Regular style={iconStyle} />
					Key Features
				</Flex>
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={() => setChangelogOpen(true)}>
				<Flex align="center" gap="2">
					<DocumentBulletList20Regular style={iconStyle} />
					Changelog & Updates
				</Flex>
			</DropdownMenu.Item>
		</>
	);
};

export const HelpMenu = (props: HelpMenuProps) => {
	if (props.variant === "submenu") {
		return (
			<DropdownMenu.Sub>
				<DropdownMenu.SubTrigger>
					<Trans i18nKey="topBar.menu.help">Help</Trans>
				</DropdownMenu.SubTrigger>
				<DropdownMenu.SubContent>
					<HelpMenuItems />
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
						<Trans i18nKey="topBar.menu.help">Help</Trans>
					</Button>
				</DropdownMenu.Trigger>
			</Toolbar.Button>
			<DropdownMenu.Content>
				<HelpMenuItems />
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	);
};
