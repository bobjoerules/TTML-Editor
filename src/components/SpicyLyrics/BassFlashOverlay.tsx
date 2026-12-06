import { memo, useEffect, useRef } from "react";
import { audioEngine } from "$/modules/audio/audio-engine";

export const BassFlashOverlay = memo(
	({ isPlaying }: { isPlaying: boolean }) => {
		const overlayRef = useRef<HTMLDivElement>(null);

		useEffect(() => {
			const el = overlayRef.current;
			if (!el) return;

			if (!isPlaying) {
				el.style.opacity = "0";
				return;
			}

			let rafId = 0;
			let avgBass = 0;
			let flash = 0;
			let lastTime = 0;
			const bins = new Uint8Array(audioEngine.analyserNode.frequencyBinCount);

			const tick = (now: number) => {
				const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.1) : 0.016;
				lastTime = now;

				audioEngine.analyserNode.getByteFrequencyData(bins);
				const b0 = bins[0] ?? 0;
				const b1 = bins[1] ?? 0;
				const b2 = bins[2] ?? 0;
				const b3 = bins[3] ?? 0;
				const bassEnergy =
					(b0 * 1.3 + b1 * 1.2 + b2 + b3 * 0.6) / (4.1 * 255);

				if (avgBass === 0) avgBass = bassEnergy;
				avgBass += (bassEnergy - avgBass) * (1 - Math.exp(-4.5 * dt));

				const punch = bassEnergy - avgBass;
				if (punch > 0.045 && bassEnergy > 0.28) {
					const target = Math.min(
						1,
						punch * 6.5 + Math.max(0, bassEnergy - 0.45) * 0.7,
					);
					if (target > flash) flash = target;
				} else {
					flash *= Math.exp(-10 * dt);
				}

				el.style.opacity = (flash * 0.48).toFixed(3);
				rafId = requestAnimationFrame(tick);
			};

			rafId = requestAnimationFrame(tick);
			return () => {
				if (rafId) cancelAnimationFrame(rafId);
				el.style.opacity = "0";
			};
		}, [isPlaying]);

		return (
			<div
				ref={overlayRef}
				aria-hidden="true"
				style={{
					position: "absolute",
					inset: 0,
					pointerEvents: "none",
					zIndex: 4,
					opacity: 0,
					mixBlendMode: "screen",
					background:
						"radial-gradient(ellipse 90% 85% at 50% 50%, rgba(255, 255, 255, 0.28) 0%, color-mix(in srgb, var(--spicy-accent, #ffffff) 45%, rgba(255, 255, 255, 0.18)) 55%, rgba(255, 255, 255, 0.34) 100%)",
					willChange: "opacity",
				}}
			/>
		);
	},
);
