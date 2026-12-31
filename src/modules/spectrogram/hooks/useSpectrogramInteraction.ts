import { useAtom, useStore } from "jotai";
import { useAtomValue } from "jotai/index";
import { useCallback, useEffect, useRef } from "react";
import {
	audioBufferAtom,
	audioPlayingAtom,
	currentTimeAtom,
} from "$/modules/audio/states";
import {
	spectrogramPlayheadTrackingModeAtom,
	spectrogramScrollLeftAtom,
	spectrogramZoomAtom,
} from "$/modules/spectrogram/states";

const clampZoom = (z: number) => Math.max(50, Math.min(z, 10000));

export function useSpectrogramInteraction(
	scrollContainerRef: React.RefObject<HTMLDivElement | null>,
	containerWidth: number,
	virtualScrollContentRef?: React.RefObject<HTMLDivElement | null>,
) {
	const store = useStore();
	const audioBuffer = useAtomValue(audioBufferAtom);
	const playheadTrackingMode = useAtomValue(
		spectrogramPlayheadTrackingModeAtom,
	);
	const [zoom, setZoom] = useAtom(spectrogramZoomAtom);
	const [scrollLeft, setScrollLeft] = useAtom(spectrogramScrollLeftAtom);

	const targetScrollLeftRef = useRef(scrollLeft);
	const targetZoomRef = useRef(zoom);
	const animationFrameRef = useRef<number | null>(null);
	const currentScrollLeftRef = useRef(scrollLeft);
	const currentZoomRef = useRef(zoom);
	const autoPausedRef = useRef(false);
	const wasPlayingRef = useRef(false);

	const animationLoop = useCallback(() => {
		const targetScroll = targetScrollLeftRef.current;
		const targetZoom = targetZoomRef.current;
		const currentScroll = currentScrollLeftRef.current;
		const currentZoom = currentZoomRef.current;

		const lerpFactor = 0.35;
		const nextScroll =
			(1 - lerpFactor) * currentScroll + lerpFactor * targetScroll;
		const nextZoom = (1 - lerpFactor) * currentZoom + lerpFactor * targetZoom;

		const scrollDiff = Math.abs(nextScroll - targetScroll);
		const zoomDiff = Math.abs(nextZoom - targetZoom);

		if (scrollDiff < 1 && zoomDiff < 2) {
			setScrollLeft(targetScroll);
			setZoom(targetZoom);
			animationFrameRef.current = null;
		} else {
			setScrollLeft(nextScroll);
			setZoom(nextZoom);
			animationFrameRef.current = requestAnimationFrame(animationLoop);
		}
	}, [setScrollLeft, setZoom]);

	const startAnimation = useCallback(() => {
		if (animationFrameRef.current === null) {
			animationFrameRef.current = requestAnimationFrame(animationLoop);
		}
	}, [animationLoop]);

	const handleWheelScroll = useCallback(
		(event: WheelEvent) => {
			if (!scrollContainerRef.current || !audioBuffer) {
				return;
			}
			event.preventDefault();

			const container = scrollContainerRef.current;
			const rect = container.getBoundingClientRect();
			const mouseX = event.clientX - rect.left;

			if (event.ctrlKey) {
				const currentZoom = targetZoomRef.current;
				const currentScroll = targetScrollLeftRef.current;

				const timeAtCursor = (currentScroll + mouseX) / currentZoom;
				const zoomFactor = event.deltaY < 0 ? 1.15 : 0.85;
				const newZoom = clampZoom(currentZoom * zoomFactor);
				if (newZoom === currentZoom) return;

				const newScrollLeft = timeAtCursor * newZoom - mouseX;

				const totalWidth = audioBuffer.duration * newZoom;
				const maxScrollLeft = Math.max(0, totalWidth - containerWidth);
				const clampedScrollLeft = Math.max(
					0,
					Math.min(newScrollLeft, maxScrollLeft),
				);

				targetZoomRef.current = newZoom;
				targetScrollLeftRef.current = clampedScrollLeft;
			} else {
				const scrollAmount = event.deltaY + event.deltaX;
				if (scrollAmount !== 0) {
					if (
						playheadTrackingMode === "auto" ||
						playheadTrackingMode === "auto-snap"
					) {
						autoPausedRef.current = true;
					}
					const newScrollLeft = targetScrollLeftRef.current + scrollAmount;

					const totalWidth = audioBuffer.duration * targetZoomRef.current;
					const maxScrollLeft = Math.max(0, totalWidth - containerWidth);
					const clampedScrollLeft = Math.max(
						0,
						Math.min(newScrollLeft, maxScrollLeft),
					);

					targetScrollLeftRef.current = clampedScrollLeft;
				}
			}

			startAnimation();
		},
		[
			startAnimation,
			audioBuffer,
			containerWidth,
			scrollContainerRef,
			playheadTrackingMode,
		],
	);

	useEffect(() => {
		const container = scrollContainerRef.current;
		if (!container) return;

		container.addEventListener("wheel", handleWheelScroll, { passive: false });

		return () => {
			container.removeEventListener("wheel", handleWheelScroll);
		};
	}, [handleWheelScroll, scrollContainerRef]);

	useEffect(() => {
		currentScrollLeftRef.current = scrollLeft;
		if (animationFrameRef.current === null) {
			targetScrollLeftRef.current = scrollLeft;
		}
	}, [scrollLeft]);

	useEffect(() => {
		currentZoomRef.current = zoom;
		if (animationFrameRef.current === null) {
			targetZoomRef.current = zoom;
		}
	}, [zoom]);

	useEffect(() => {
		if (!audioBuffer) {
			setScrollLeft(0);
			targetScrollLeftRef.current = 0;
			currentScrollLeftRef.current = 0;
		}
	}, [audioBuffer, setScrollLeft]);

	useEffect(() => {
		autoPausedRef.current = false;
	}, [playheadTrackingMode]);

	useEffect(() => {
		wasPlayingRef.current = store.get(audioPlayingAtom);
		return store.sub(audioPlayingAtom, () => {
			const isPlaying = store.get(audioPlayingAtom);
			if (isPlaying && !wasPlayingRef.current) {
				autoPausedRef.current = false;
			}
			wasPlayingRef.current = isPlaying;
		});
	}, [store]);

	useEffect(() => {
		if (!audioBuffer || containerWidth <= 0 || playheadTrackingMode === "off")
			return;

		const totalWidth = audioBuffer.duration * zoom;
		const maxScrollLeft = Math.max(0, totalWidth - containerWidth);
		let followRafId: number | null = null;

		const syncScrollToPlayhead = () => {
			const currentTime = store.get(currentTimeAtom);
			const playheadX = (currentTime / 1000) * zoom;
			const shouldFollow =
				playheadTrackingMode === "follow" ||
				(playheadTrackingMode === "auto" && !autoPausedRef.current);

			if (shouldFollow) {
				const targetScroll = playheadX - containerWidth / 2;
				const clampedScroll = Math.max(
					0,
					Math.min(targetScroll, maxScrollLeft),
				);
				if (Math.abs(clampedScroll - currentScrollLeftRef.current) < 0.05)
					return;

				if (animationFrameRef.current !== null) {
					cancelAnimationFrame(animationFrameRef.current);
					animationFrameRef.current = null;
				}

				currentScrollLeftRef.current = clampedScroll;
				targetScrollLeftRef.current = clampedScroll;
				if (virtualScrollContentRef?.current) {
					virtualScrollContentRef.current.style.transform = `translate3d(${-clampedScroll}px, 0, 0)`;
				}
				setScrollLeft(clampedScroll);
			} else if (
				playheadTrackingMode === "snap" ||
				(playheadTrackingMode === "auto-snap" && !autoPausedRef.current)
			) {
				const currentScroll = currentScrollLeftRef.current;
				const isPastRight = playheadX >= currentScroll + containerWidth;
				const isBeforeLeft = playheadX < currentScroll;

				if (isPastRight || isBeforeLeft) {
					const clampedScroll = Math.max(
						0,
						Math.min(playheadX, maxScrollLeft),
					);
					if (Math.abs(clampedScroll - currentScrollLeftRef.current) < 0.5)
						return;

					if (animationFrameRef.current !== null) {
						cancelAnimationFrame(animationFrameRef.current);
						animationFrameRef.current = null;
					}

					currentScrollLeftRef.current = clampedScroll;
					targetScrollLeftRef.current = clampedScroll;
					if (virtualScrollContentRef?.current) {
						virtualScrollContentRef.current.style.transform = `translate3d(${-clampedScroll}px, 0, 0)`;
					}
					setScrollLeft(clampedScroll);
				}
			}
		};

		const tick = () => {
			syncScrollToPlayhead();
			if (
				store.get(audioPlayingAtom) &&
				(playheadTrackingMode === "follow" ||
					(playheadTrackingMode === "auto" && !autoPausedRef.current))
			) {
				followRafId = requestAnimationFrame(tick);
			} else {
				followRafId = null;
			}
		};

		const ensureFollowLoop = () => {
			if (
				followRafId === null &&
				store.get(audioPlayingAtom) &&
				(playheadTrackingMode === "follow" ||
					(playheadTrackingMode === "auto" && !autoPausedRef.current))
			) {
				followRafId = requestAnimationFrame(tick);
			}
		};

		syncScrollToPlayhead();
		ensureFollowLoop();

		const unsubTime = store.sub(currentTimeAtom, syncScrollToPlayhead);
		const unsubPlaying = store.sub(audioPlayingAtom, () => {
			if (store.get(audioPlayingAtom)) {
				syncScrollToPlayhead();
				ensureFollowLoop();
			} else if (followRafId !== null) {
				cancelAnimationFrame(followRafId);
				followRafId = null;
			}
		});

		return () => {
			unsubTime();
			unsubPlaying();
			if (followRafId !== null) {
				cancelAnimationFrame(followRafId);
			}
		};
	}, [
		store,
		playheadTrackingMode,
		zoom,
		containerWidth,
		audioBuffer,
		setScrollLeft,
	]);

	return {
		zoom,
		scrollLeft,
		isZooming: Math.abs(zoom - targetZoomRef.current) > 0.01,
		targetZoomRef,
	};
}
