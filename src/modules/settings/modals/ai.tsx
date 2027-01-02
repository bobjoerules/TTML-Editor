import {
	Bot24Regular,
	Key24Regular,
	Server24Regular,
} from "@fluentui/react-icons";
import {
	Box,
	Button,
	Card,
	Flex,
	Heading,
	Switch,
	Text,
	TextField,
} from "@radix-ui/themes";
import { useAtom } from "jotai";
import { useTranslation } from "react-i18next";
import {
	aiSidebarApiKeyAtom,
	clearStoredAiApiKeyAtom,
} from "$/modules/ai-sidebar/states";
import {
	aiSidebarBaseUrlAtom,
	aiSidebarEnabledAtom,
	aiSidebarModelAtom,
	aiSidebarPersistKeyAtom,
} from "$/modules/settings/states";

interface AiProviderPreset {
	id: string;
	label: string;
	baseUrl: string;
	model: string;
	keyHint: string;
}

const AI_PROVIDER_PRESETS: AiProviderPreset[] = [
	{
		id: "openai",
		label: "OpenAI",
		baseUrl: "https://api.openai.com/v1",
		model: "gpt-4o-mini",
		keyHint: "sk-...",
	},
	{
		id: "gemini",
		label: "Gemini",
		baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
		model: "gemini-3.5-flash-lite",
		keyHint: "AIza...",
	},
	{
		id: "openrouter",
		label: "OpenRouter",
		baseUrl: "https://openrouter.ai/api/v1",
		model: "google/gemini-2.5-flash",
		keyHint: "sk-or-...",
	},
	{
		id: "groq",
		label: "Groq",
		baseUrl: "https://api.groq.com/openai/v1",
		model: "llama-3.3-70b-versatile",
		keyHint: "gsk_...",
	},
	{
		id: "deepseek",
		label: "DeepSeek",
		baseUrl: "https://api.deepseek.com/v1",
		model: "deepseek-chat",
		keyHint: "sk-...",
	},
	{
		id: "ollama",
		label: "Ollama (Local)",
		baseUrl: "http://localhost:11434/v1",
		model: "llama3.2",
		keyHint: "Optional for local Ollama",
	},
];

export function SettingsAiTab() {
	const [enabled, setEnabled] = useAtom(aiSidebarEnabledAtom);
	const [baseUrl, setBaseUrl] = useAtom(aiSidebarBaseUrlAtom);
	const [model, setModel] = useAtom(aiSidebarModelAtom);
	const [apiKey, setApiKey] = useAtom(aiSidebarApiKeyAtom);
	const [persistKey, setPersistKey] = useAtom(aiSidebarPersistKeyAtom);
	const [, clearStoredKey] = useAtom(clearStoredAiApiKeyAtom);
	const { t } = useTranslation();

	const activePreset = AI_PROVIDER_PRESETS.find(
		(preset) =>
			baseUrl.replace(/\/+$/, "").toLowerCase() ===
			preset.baseUrl.toLowerCase(),
	);

	const setPersistence = (nextEnabled: boolean) => {
		setPersistKey(nextEnabled);
		if (nextEnabled) {
			setApiKey(apiKey);
		} else {
			clearStoredKey();
		}
	};

	const isLocalEndpoint =
		baseUrl.includes("localhost") || baseUrl.includes("127.0.0.1");

	return (
		<Flex direction="column" gap="4">
			<Heading size="4">{t("settings.ai.title", "AI Checker")}</Heading>
			<Text size="2" color="gray">
				{t(
					"settings.ai.description",
					"Bring any OpenAI-compatible AI provider (OpenAI, Gemini, OpenRouter, Groq, DeepSeek, or local Ollama) to check lyrics for spelling, syllable splits, capitalization, punctuation, and transcription mistakes.",
				)}
			</Text>
			<Card data-setting-id="ai-checker-enabled" data-section-id="ai-general">
				<Text as="label">
					<Flex gap="3" align="center">
						<Bot24Regular />
						<Flex direction="column" gap="1" flexGrow="1">
							<Text>{t("settings.assistant.aiChecker", "AI Checker")}</Text>
							<Text size="1" color="gray">
								{t(
									"settings.assistant.aiCheckerDesc",
									"Enable the manual AI checker sidebar in Review Mode.",
								)}
							</Text>
						</Flex>
						<Switch checked={enabled} onCheckedChange={setEnabled} />
					</Flex>
				</Text>
			</Card>
			<Card data-setting-id="ai-provider" data-section-id="ai-provider">
				<Flex direction="column" gap="3">
					<Flex gap="3" align="center">
						<Server24Regular />
						<Flex direction="column" gap="1" flexGrow="1">
							<Text>{t("settings.ai.provider", "Provider & Endpoint")}</Text>
							<Text size="1" color="gray">
								{t(
									"settings.ai.providerDesc",
									"Pick a preset below or enter any OpenAI-compatible base URL and model.",
								)}
							</Text>
						</Flex>
					</Flex>
					<Flex gap="2" wrap="wrap">
						{AI_PROVIDER_PRESETS.map((preset) => {
							const isSelected = activePreset?.id === preset.id;
							return (
								<Button
									key={preset.id}
									type="button"
									size="1"
									variant={isSelected ? "solid" : "soft"}
									color={isSelected ? undefined : "gray"}
									style={{ cursor: "pointer" }}
									onClick={() => {
										setBaseUrl(preset.baseUrl);
										setModel(preset.model);
									}}
								>
									{preset.label}
								</Button>
							);
						})}
					</Flex>
					<Flex direction="column" gap="1">
						<Text size="1" color="gray" weight="medium">
							{t("settings.ai.baseUrlLabel", "Base URL")}
						</Text>
						<TextField.Root
							value={baseUrl}
							onChange={(event) => setBaseUrl(event.target.value)}
							placeholder="https://api.openai.com/v1"
						/>
					</Flex>
					<Flex direction="column" gap="1">
						<Text size="1" color="gray" weight="medium">
							{t("settings.ai.modelLabel", "Model")}
						</Text>
						<TextField.Root
							value={model}
							onChange={(event) => setModel(event.target.value)}
							placeholder="gpt-4o-mini"
						/>
					</Flex>
				</Flex>
			</Card>
			<Card data-setting-id="ai-api-key" data-section-id="ai-key">
				<Flex direction="column" gap="3">
					<Flex gap="3" align="center">
						<Key24Regular />
						<Flex direction="column" gap="1" flexGrow="1">
							<Text>{t("settings.ai.apiKey", "API key")}</Text>
							<Text size="1" color="gray">
								{isLocalEndpoint
									? t(
											"settings.ai.apiKeyLocalDesc",
											"Optional for local endpoints like Ollama.",
										)
									: t(
											"settings.ai.apiKeyDesc",
											"Required only when you manually run a check.",
										)}
							</Text>
						</Flex>
					</Flex>
					<TextField.Root
						type="password"
						value={apiKey}
						onChange={(event) => setApiKey(event.target.value)}
						placeholder={activePreset?.keyHint || "sk-..."}
					/>
					<Flex justify="between" align="center" gap="3">
						<Box>
							<Text>
								{t("settings.ai.storeKey", "Store key on this device")}
							</Text>
							<Text size="1" color="red" as="div">
								{t(
									"settings.ai.storeKeyWarning",
									"This stores the key in plain browser local storage. It is excluded from backups, but not encrypted.",
								)}
							</Text>
						</Box>
						<Switch checked={persistKey} onCheckedChange={setPersistence} />
					</Flex>
				</Flex>
			</Card>
		</Flex>
	);
}
