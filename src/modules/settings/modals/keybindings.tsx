import { Keyboard12324Regular } from "@fluentui/react-icons";
import { Box, Card, Flex, Heading, Select, Text } from "@radix-ui/themes";
import { useAtom } from "jotai";
import { useTranslation } from "react-i18next";
import { AutoKeyBindingSettingsPanel } from "$/modules/keyboard/components/SettingsPanel";
import { KeyboardViewSection } from "$/modules/keyboard/view/KeyboardViewSection";
import {
	KeyBindingTriggerMode,
	keyBindingTriggerModeAtom,
} from "$/utils/keybindings";

export const SettingsKeyBindingsDialog = () => {
	const { t } = useTranslation();
	const [keyBindingTriggerMode, setKeyBindingTriggerMode] = useAtom(
		keyBindingTriggerModeAtom,
	);

	return (
		<Flex direction="column" gap="4">
			<Flex direction="column" gap="2" data-section-id="keybinding-input">
				<Heading size="4">
					{t("settings.group.keybindingInput", "Input Timing")}
				</Heading>
				<Card data-setting-id="keybinding-trigger">
					<Flex gap="3" align="center">
						<Keyboard12324Regular />
						<Box flexGrow="1">
							<Flex align="center" justify="between" gap="4">
								<Flex direction="column" gap="1">
									<Text>
										{t(
											"settings.common.keyBindingTrigger",
											"Keybinding Trigger Timing",
										)}
									</Text>
									<Text size="1" color="gray">
										{t(
											"settings.common.keyBindingTriggerDesc",
											"Whether keybindings are triggered on key down or key up",
										)}
									</Text>
								</Flex>

								<Select.Root
									value={keyBindingTriggerMode}
									onValueChange={(v) =>
										setKeyBindingTriggerMode(v as KeyBindingTriggerMode)
									}
								>
									<Select.Trigger />
									<Select.Content>
										<Select.Item value={KeyBindingTriggerMode.KeyDown}>
											{t(
												"settings.common.keyBindingTriggerOptions.keyDown",
												"Trigger on Key Down",
											)}
										</Select.Item>
										<Select.Item value={KeyBindingTriggerMode.KeyUp}>
											{t(
												"settings.common.keyBindingTriggerOptions.keyUp",
												"Trigger on Key Up",
											)}
										</Select.Item>
									</Select.Content>
								</Select.Root>
							</Flex>
						</Box>
					</Flex>
				</Card>
			</Flex>

			<Flex
				direction="column"
				gap="2"
				data-section-id="keybinding-map"
				data-setting-id="keybindings-shortcuts"
			>
				<KeyboardViewSection />
				<AutoKeyBindingSettingsPanel />
			</Flex>
		</Flex>
	);
};
