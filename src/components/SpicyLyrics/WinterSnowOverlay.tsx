/**
 * Adapted from Spicy Lyrics Seasonal WinterSnow (AGPL-3.0-or-later).
 * Original project: https://github.com/Spikerko/spicy-lyrics
 */

import { memo, useEffect, useRef, useState } from "react";
import iceBorderUrl from "./ice-border.jpg";

interface Flake {
	x: number;
	y: number;
	depth: number;
	radius: number;
	fallSpeed: number;
	swayPhase: number;
	swaySpeed: number;
	swayAmount: number;
	opacity: number;
}

const FLAKES_PER_FULL_HD = 200;
const MIN_FLAKES = 40;
const MAX_FLAKES = 360;
const MAX_FRAME_DELTA_S = 0.1;

function makeSprite(doc: Document): HTMLCanvasElement {
	const size = 64;
	const el = doc.createElement("canvas");
	el.width = el.height = size;
	const c = el.getContext("2d");
	if (c) {
		const g = c.createRadialGradient(
			size / 2,
			size / 2,
			0,
			size / 2,
			size / 2,
			size / 2,
		);
		g.addColorStop(0, "rgba(255, 255, 255, 1)");
		g.addColorStop(0.3, "rgba(255, 255, 255, 0.9)");
		g.addColorStop(0.5, "rgba(230, 236, 245, 0.55)");
		g.addColorStop(0.7, "rgba(70, 85, 105, 0.22)");
		g.addColorStop(1, "rgba(70, 85, 105, 0)");
		c.fillStyle = g;
		c.fillRect(0, 0, size, size);
	}
	return el;
}

function createFlake(width: number, height: number, randomY: boolean): Flake {
	const depth = 0.2 + Math.random() * 0.8;
	const isBokeh = Math.random() < 0.14;
	return {
		x: Math.random() * width,
		y: randomY ? Math.random() * height : -16,
		depth,
		radius: isBokeh ? 5.5 + Math.random() * 6 : 1.2 + depth * 3.0,
		fallSpeed: isBokeh ? 18 + depth * 28 : 22 + depth * 42,
		swayPhase: Math.random() * Math.PI * 2,
		swaySpeed: 0.65 + Math.random() * 1.1,
		swayAmount: 8 + depth * 18,
		opacity: isBokeh ? 0.08 + Math.random() * 0.12 : 0.22 + depth * 0.58,
	};
}

export const WinterSnowOverlay = memo(
	({ isPlaying = false }: { isPlaying?: boolean }) => {
		const rootRef = useRef<HTMLDivElement>(null);
		const flakesRef = useRef<HTMLCanvasElement>(null);
		const isPlayingRef = useRef(isPlaying);
		isPlayingRef.current = isPlaying;
		const [size, setSize] = useState({ width: 0, height: 0 });

		useEffect(() => {
			const root = rootRef.current;
			const flakesCanvas = flakesRef.current;
			if (!root || !flakesCanvas) return;

			const ctx = flakesCanvas.getContext("2d");
			if (!ctx) return;

			const sprite = makeSprite(root.ownerDocument);
			const reducedMotion = window.matchMedia(
				"(prefers-reduced-motion: reduce)",
			).matches;

			let width = root.clientWidth;
			let height = root.clientHeight;
			let dpr = window.devicePixelRatio || 1;
			let flakes: Flake[] = [];
			let rafId = 0;
			let lastTime = 0;

			const syncSize = (nextW: number, nextH: number) => {
				if (nextW <= 0 || nextH <= 0) return;
				setSize((prev) =>
					prev.width === nextW && prev.height === nextH
						? prev
						: { width: nextW, height: nextH },
				);
				const prevW = width || nextW;
				const prevH = height || nextH;
				width = nextW;
				height = nextH;
				dpr = window.devicePixelRatio || 1;

				flakesCanvas.width = Math.round(width * dpr);
				flakesCanvas.height = Math.round(height * dpr);
				ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

				const areaRatio = (width * height) / (1920 * 1080);
				const targetCount = Math.max(
					MIN_FLAKES,
					Math.min(MAX_FLAKES, Math.round(FLAKES_PER_FULL_HD * areaRatio)),
				);

				if (flakes.length === 0) {
					flakes = Array.from({ length: targetCount }, () =>
						createFlake(width, height, true),
					);
				} else {
					const sx = width / prevW;
					const sy = height / prevH;
					for (const f of flakes) {
						f.x *= sx;
						f.y *= sy;
					}
					while (flakes.length < targetCount) {
						flakes.push(createFlake(width, height, true));
					}
					if (flakes.length > targetCount) {
						flakes.length = targetCount;
					}
				}
			};

			const ro = new ResizeObserver(([entry]) => {
				syncSize(entry.contentRect.width, entry.contentRect.height);
			});
			ro.observe(root);
			syncSize(width, height);

			const tick = (now: number) => {
				const dt = lastTime
					? Math.min((now - lastTime) / 1000, MAX_FRAME_DELTA_S)
					: 0.016;
				lastTime = now;

				if (!reducedMotion && width > 0 && height > 0) {
					const speedMul = isPlayingRef.current ? 1 : 0.35;
					const wind = Math.sin(now * 0.00009) * 14 * speedMul;
					ctx.clearRect(0, 0, width, height);

					for (const f of flakes) {
						f.swayPhase += f.swaySpeed * dt;
						f.y += f.fallSpeed * speedMul * dt;
						f.x +=
							(Math.sin(f.swayPhase) * f.swayAmount + wind * f.depth) * dt;

						if (f.y - f.radius > height) {
							f.y = -f.radius * 2;
							f.x = Math.random() * width;
						}
						if (f.x < -f.radius * 2) f.x = width + f.radius * 2;
						else if (f.x > width + f.radius * 2) f.x = -f.radius * 2;

						ctx.globalAlpha = f.opacity;
						const d = f.radius * 2;
						ctx.drawImage(sprite, f.x - f.radius, f.y - f.radius, d, d);
					}
					ctx.globalAlpha = 1;
				}
				rafId = requestAnimationFrame(tick);
			};

			if (!reducedMotion) {
				rafId = requestAnimationFrame(tick);
			}

			return () => {
				ro.disconnect();
				if (rafId) cancelAnimationFrame(rafId);
			};
		}, []);

		const isPortrait = size.height > size.width && size.width > 0;

		return (
			<div
				ref={rootRef}
				aria-hidden="true"
				style={{
					position: "absolute",
					inset: 0,
					pointerEvents: "none",
					zIndex: 5,
					overflow: "hidden",
				}}
			>
				<img
					src={iceBorderUrl}
					alt=""
					draggable={false}
					style={{
						position: "absolute",
						top: "50%",
						left: "50%",
						width: isPortrait ? `${size.height}px` : "100%",
						height: isPortrait ? `${size.width}px` : "100%",
						transform: isPortrait
							? "translate(-50%, -50%) rotate(90deg)"
							: "translate(-50%, -50%)",
						objectFit: "cover",
						mixBlendMode: "screen",
						opacity: 0.85,
						maskImage:
							"radial-gradient(ellipse 86% 82% at 50% 50%, transparent 56%, rgba(0, 0, 0, 0.5) 80%, #000 100%)",
						WebkitMaskImage:
							"radial-gradient(ellipse 86% 82% at 50% 50%, transparent 56%, rgba(0, 0, 0, 0.5) 80%, #000 100%)",
					}}
				/>
				<canvas
					ref={flakesRef}
					style={{
						position: "absolute",
						inset: 0,
						width: "100%",
						height: "100%",
					}}
				/>
			</div>
		);
	},
);
