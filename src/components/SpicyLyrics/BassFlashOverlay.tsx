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
			let prevBass = 0;
			let flash = 0;
			let lastTime = 0;
			const bins = new Uint8Array(audioEngine.analyserNode.frequencyBinCount);

			const tick = (now: number) => {
				const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.1) : 0.016;
				lastTime = now;

				audioEngine.analyserNode.getByteFrequencyData(bins);
				const b0 = (bins[0] ?? 0) / 255;
				const b1 = (bins[1] ?? 0) / 255;
				const b2 = (bins[2] ?? 0) / 255;
				const peakBass = Math.max(b0, b1);
				const avgBand = (b0 + b1 + b2 * 0.65) / 2.65;
				const bassEnergy = peakBass * 0.65 + avgBand * 0.35;

				if (avgBass === 0) {
					avgBass = bassEnergy;
					prevBass = bassEnergy;
				}

				// Rise slowly so kicks and 808s stand out; fall faster so rapid beats re-arm quickly.
				const avgRate = bassEnergy > avgBass ? 1.6 : 6.0;
				avgBass += (bassEnergy - avgBass) * (1 - Math.exp(-avgRate * dt));

				const punch = bassEnergy - avgBass;
				const deltaBass = bassEnergy - prevBass;
				prevBass = bassEnergy;

				const isOnset =
					(punch > 0.022 && bassEnergy > 0.15) ||
					(deltaBass > 0.014 && bassEnergy > 0.18);

				if (isOnset) {
					const target = Math.min(
						1,
						Math.max(0, punch) * 8.5 +
							Math.max(0, deltaBass) * 7.0 +
							Math.max(0, bassEnergy - 0.35) * 0.45,
					);
					if (target > flash) flash = target;
				} else {
					flash *= Math.exp(-11 * dt);
					const sustainFloor = Math.max(0, bassEnergy - 0.6) * 0.45;
					if (sustainFloor > flash) flash = sustainFloor;
				}

				el.style.opacity = (flash * 0.75).toFixed(3);
				rafId = requestAnimationFrame(tick);
			};

			rafId = requestAnimationFrame(tick);
			return () => {
				if (rafId) cancelAnimationFrame(rafId);
				el.style.opacity = "0";
			};
		}, [isPlaying]);

		const cornerGlow = (pos: string) =>
			`radial-gradient(ellipse 55% 55% at ${pos}, color-mix(in srgb, var(--spicy-accent, #ffffff) 55%, rgba(255, 255, 255, 0.85)) 0%, color-mix(in srgb, var(--spicy-accent, #ffffff) 35%, rgba(255, 255, 255, 0.28)) 32%, transparent 72%)`;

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
					background: [
						cornerGlow("0% 0%"),
						cornerGlow("100% 0%"),
						cornerGlow("0% 100%"),
						cornerGlow("100% 100%"),
					].join(", "),
					willChange: "opacity",
				}}
			/>
		);
	},
);
