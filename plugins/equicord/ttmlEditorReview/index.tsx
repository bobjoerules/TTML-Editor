/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { Button } from "@components/Button";
import definePlugin, { OptionType } from "@utils/types";
import { showToast, useEffect } from "@webpack/common";

const settings = definePluginSettings({
    bridgePort: {
        type: OptionType.NUMBER,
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

        showToast({
            text: `Opened "${att.filename || "TTML"}" in TTML Editor Review Mode`,
            variant: "success",
        });
    } catch {
        showToast({
            text: "TTML Editor isn't open.",
            variant: "critical",
        });
    }
}

function TtmlReviewButtons({ attachments }: { attachments: MessageAttachment[]; }) {
    const port = Number(settings.store.bridgePort) || 45821;

    useEffect(() => {
        window.dispatchEvent(new Event("vc-ttml-row-sync"));
        return () => {
            window.dispatchEvent(new Event("vc-ttml-row-sync"));
        };
    }, []);

    return (
        <div
            data-ttml-review-row="true"
            style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center", marginTop: "6px" }}
        >
            {attachments.map(att => (
                <Button
                    key={att.id}
                    size="small"
                    variant="primary"
                    title={`Review ${att.filename || "TTML"} in TTML Editor`}
                    onClick={() => void sendToTtmlEditor(att, port)}
                >
                    Review
                </Button>
            ))}
        </div>
    );
}

export default definePlugin({
    name: "TTMLEditorReview",
    description: "Adds a Review in TTML Editor button on .ttml attachments in Discord to open them in Review Mode and auto-download audio.",
    tags: ["Utility", "Media"],
    authors: [{ name: "TTML Editor", id: 0n }],
    settings,

    renderMessageAccessory(props) {
        const attachments: MessageAttachment[] = props?.message?.attachments || [];
        const ttmlAttachments = attachments.filter(att =>
            /\.ttml$/i.test(att.filename || ""),
        );
        if (ttmlAttachments.length === 0) return null;

        return <TtmlReviewButtons attachments={ttmlAttachments} />;
    },
});
