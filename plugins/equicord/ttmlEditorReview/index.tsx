import { definePluginSettings } from "@api/Settings";
import { definePlugin } from "@utils/types";
import { Button, React, Toasts } from "@webpack/common";

const BRIDGE_URL = "http://127.0.0.1:45821/review";

const settings = definePluginSettings({
	bridgePort: {
		type: 1, // OptionType.NUMBER
		description: "Local TTML Editor bridge port (default 45821)",
		default: 45821,
	},
});

interface MessageAttachment {
	id: string;
	filename?: string;
	url?: string;
	proxy_url?: string;
}

async function sendToTtmlEditor(att: MessageAttachment, port: number) {
	const url = att.url || att.proxy_url;
	if (!url) return;

	try {
		let content: string | undefined;
		try {
			const res = await fetch(url);
			if (res.ok) {
				content = await res.text();
			}
		} catch {
			// Let TTML Editor fetch the URL directly if Discord CORS blocks fetch
		}

		const response = await fetch(`http://127.0.0.1:${port}/review`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				url,
				filename: att.filename || "discord-attachment.ttml",
				content,
			}),
		});

		if (!response.ok) {
			throw new Error(`HTTP ${response.status}`);
		}

		Toasts.show({
			message: `Opened "${att.filename || "TTML"}" in TTML Editor Review Mode`,
			type: Toasts.Type.SUCCESS,
			id: Toasts.genId(),
		});
	} catch {
		Toasts.show({
			message: "Could not reach TTML Editor. Make sure the desktop app is running.",
			type: Toasts.Type.FAILURE,
			id: Toasts.genId(),
		});
	}
}

export default definePlugin({
	name: "TTMLEditorReview",
	description:
		"Adds a Review in TTML Editor button on .ttml attachments in Discord to open them in Review Mode and auto-download audio.",
	authors: [{ name: "TTML Editor", id: 0n }],
	settings,

	renderMessageAccessory(props) {
		const attachments: MessageAttachment[] = props?.message?.attachments || [];
		const ttmlAttachments = attachments.filter((att) =>
			/\.ttml$/i.test(att.filename || ""),
		);
		if (ttmlAttachments.length === 0) return null;

		const port = Number(settings.store.bridgePort) || 45821;

		return (
			<div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "6px" }}>
				{ttmlAttachments.map((att) => (
					<Button
						key={att.id}
						size={Button.Sizes.SMALL}
						color={Button.Colors.BRAND}
						onClick={() => void sendToTtmlEditor(att, port)}
					>
						Review {att.filename} in TTML Editor
					</Button>
				))}
			</div>
		);
	},
});
