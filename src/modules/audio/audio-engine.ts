import i18next from "i18next";
import {
	type AudioTaskType,
	audioBufferAtom,
	audioCoverArtAtom,
	audioErrorAtom,
	audioTaskStateAtom,
	auditionTimeAtom,
	EQ_FREQUENCIES,
	equalizerEnabledAtom,
	equalizerGainsAtom,
	loadedAudioAtom,
	loadedAudioFileNameAtom,
	loadedAudioPathAtom,
} from "$/modules/audio/states/index.ts";
import { AudioWorkerClient } from "$/modules/audio/workers/audio-worker-client";
import { saveAudioToCache } from "$/modules/project/autosave/autosave";
import { audioDownloadFolderAtom } from "$/modules/settings/states/index.ts";
import { saveDownloadedAudioToFolder } from "./utils/saveDownloadedAudio";
import { globalStore } from "$/states/store.ts";
import { log } from "$/utils/logging";
import { PcmClock, replayFrame, seekFrame } from "./utils/pcm-clock";
import { clampPlaybackRate } from "./utils/playback-rate";
import type { AudioMetadata } from "./workers/types";
import playerUrl from "./worklet/audio.worklet.ts?worker&url";
import type {
	PlayerCommand,
	PlayerEvent,
	RenderReport,
	VoiceId,
} from "./worklet/protocol";
import wasmUrl from "./worklet/vendor/soundtouch_bg.wasm?url";

export const AUTO_DOWNLOAD_AUDIO_OFFSET_SECONDS = 0.03;

/**
 * Shifts an AudioBuffer's start by `seconds`:
 * - Positive `seconds` prepends silence at the start.
 * - Negative `seconds` trims `|seconds|` from the start (preserving at least 1 sample).
 */
export function shiftAudioBufferStart(
	ctx: AudioContext,
	buffer: AudioBuffer,
	seconds: number,
): AudioBuffer {
	const shiftSamples = Math.round(seconds * buffer.sampleRate);
	if (shiftSamples === 0) return buffer;
	const sampleRate = buffer.sampleRate;
	if (shiftSamples > 0) {
		const newLength = buffer.length + shiftSamples;
		const newBuffer = ctx.createBuffer(
			buffer.numberOfChannels,
			newLength,
			sampleRate,
		);
		for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
			const oldData = buffer.getChannelData(channel);
			const newData = newBuffer.getChannelData(channel);
			newData.set(oldData, shiftSamples);
		}
		return newBuffer;
	}
	const trimSamples = Math.min(buffer.length - 1, -shiftSamples);
	if (trimSamples <= 0) return buffer;
	const newLength = Math.max(1, buffer.length - trimSamples);
	const newBuffer = ctx.createBuffer(
		buffer.numberOfChannels,
		newLength,
		sampleRate,
	);
	for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
		const oldData = buffer.getChannelData(channel);
		const newData = newBuffer.getChannelData(channel);
		newData.set(oldData.subarray(trimSamples), 0);
	}
	return newBuffer;
}

/**
 * Automatically prepends silence to an AudioBuffer.
 * Used for auto-downloaded tracks whose pre-roll silence was trimmed by CDN ingestion.
 */
export function padAudioBufferStart(
	ctx: AudioContext,
	buffer: AudioBuffer,
	seconds: number,
): AudioBuffer {
	if (seconds <= 0) return buffer;
	return shiftAudioBufferStart(ctx, buffer, seconds);
}

async function resampleBufferIfNeeded(
	ctx: AudioContext,
	buffer: AudioBuffer,
): Promise<AudioBuffer> {
	if (
		!buffer.sampleRate ||
		!ctx.sampleRate ||
		buffer.sampleRate === ctx.sampleRate ||
		typeof OfflineAudioContext === "undefined"
	) {
		return buffer;
	}
	const targetLength = Math.max(
		1,
		Math.round((buffer.length / buffer.sampleRate) * ctx.sampleRate),
	);
	const offline = new OfflineAudioContext(
		buffer.numberOfChannels,
		targetLength,
		ctx.sampleRate,
	);
	const source = offline.createBufferSource();
	source.buffer = buffer;
	source.connect(offline.destination);
	source.start(0);
	return await offline.startRendering();
}

interface PendingStart {
	generation: number;
	resolve: () => void;
	reject: (error: Error) => void;
	timer: ReturnType<typeof setTimeout>;
}

const AUDIO_ERRORS = {
	noAudio: "Please load an audio file first.",
	contextStart: "Audio could not start. Try pressing Play again.",
	workletInit: "The audio player could not initialize.",
	workletStart: "The audio player did not start playback.",
} as const;

function audioErrorMessage(key: keyof typeof AUDIO_ERRORS) {
	return (
		i18next.t(`audio.error.${key}`, AUDIO_ERRORS[key]) || AUDIO_ERRORS[key]
	);
}

export class AudioEngine extends EventTarget {
	public workerClient: AudioWorkerClient;
	public currentFile: File | null = null;

	//#region Audio context basics
	private _ctx: AudioContext | null = null;
	private contextInterrupted = false;
	private contextNeedsRecovery = false;
	private recoverPromise: Promise<void> | null = null;
	private lastWallTime: number | null = null;
	private lastPerfTime: number | null = null;
	private lastCtxTime: number | null = null;
	private lastCtxState: string | null = null;

	private resetSleepBaseline(ctx: AudioContext) {
		this.lastWallTime = Date.now();
		this.lastPerfTime = performance.now();
		this.lastCtxTime = ctx.currentTime;
		this.lastCtxState = ctx.state;
	}

	private hasSleepGap(ctx: AudioContext): boolean {
		if (
			this.lastWallTime === null ||
			this.lastPerfTime === null ||
			this.lastCtxTime === null
		) {
			return false;
		}
		const now = Date.now();
		const perf = performance.now();
		const wallDelta = now - this.lastWallTime;
		const perfDelta = perf - this.lastPerfTime;
		if (wallDelta - perfDelta > 2000) return true;
		if (
			this.lastCtxState === "running" &&
			ctx.state === "running" &&
			wallDelta - (ctx.currentTime - this.lastCtxTime) * 1000 > 2000
		) {
			return true;
		}
		return false;
	}

	private handleContextStateChange = () => {
		const ctx = this._ctx;
		if (!ctx) return;
		const state = ctx.state as string;
		if (state === "interrupted") {
			this.contextInterrupted = true;
			this.contextNeedsRecovery = true;
			if (this.playing) this.pauseMusic();
			return;
		}
		if (state === "suspended" && this.playing) {
			this.contextNeedsRecovery = true;
			this.pauseMusic();
			return;
		}
		if (
			state === "running" &&
			(this.contextInterrupted || this.contextNeedsRecovery)
		) {
			this.contextInterrupted = false;
			void this.recoverAudioContext();
		}
	};

	private disposeGraphNodes() {
		this.gainNode?.disconnect?.();
		this.gainNode = null;
		for (const node of this._eqNodes) node.disconnect?.();
		this._eqNodes = [];
		this._analyserNode?.disconnect?.();
		this._analyserNode = null;
	}

	get ctx() {
		if (this._ctx) return this._ctx;
		this._ctx = new AudioContext({
			latencyHint: "interactive",
		});
		this.contextInterrupted = false;
		this.contextNeedsRecovery = false;
		this._ctx.addEventListener?.("statechange", this.handleContextStateChange);
		this.resetSleepBaseline(this._ctx);
		log(
			"AudioContext created with latency",
			this._ctx.baseLatency,
			this._ctx.outputLatency,
		);
		return this._ctx;
	}

	private _volume = 0.5;
	private gainNode: GainNode | null = null;
	private get gain() {
		if (this.gainNode) return this.gainNode;
		this.gainNode = this.ctx.createGain();
		this.gainNode.gain.value = this._volume;
		this.gainNode.connect(this.ctx.destination);
		return this.gainNode;
	}

	private _eqNodes: BiquadFilterNode[] = [];
	private get eqNodes() {
		if (this._eqNodes.length > 0) return this._eqNodes;

		const nodes: BiquadFilterNode[] = [];
		const gains = globalStore.get(equalizerGainsAtom);
		const enabled = globalStore.get(equalizerEnabledAtom);

		EQ_FREQUENCIES.forEach((freq, i) => {
			const node = this.ctx.createBiquadFilter();
			node.type =
				i === 0
					? "lowshelf"
					: i === EQ_FREQUENCIES.length - 1
						? "highshelf"
						: "peaking";
			node.frequency.value = freq;
			node.gain.value = enabled ? gains[i] : 0;
			node.Q.value = 1;
			nodes.push(node);
		});

		// Connect chain
		for (let i = 0; i < nodes.length - 1; i++) {
			nodes[i].connect(nodes[i + 1]);
		}

		// Final node connects to gain
		nodes[nodes.length - 1].connect(this.gain);

		this._eqNodes = nodes;
		return nodes;
	}

	public updateEqGains() {
		const gains = globalStore.get(equalizerGainsAtom);
		const enabled = globalStore.get(equalizerEnabledAtom);
		this.eqNodes.forEach((node, i) => {
			node.gain.setTargetAtTime(
				enabled ? gains[i] : 0,
				this.ctx.currentTime,
				0.05,
			);
		});
	}

	private _analyserNode: AnalyserNode | null = null;
	/** A read-only analysis tap for visualizers. It is connected in parallel and never changes playback output. */
	get analyserNode() {
		if (this._analyserNode) return this._analyserNode;
		const analyser = this.ctx.createAnalyser();
		analyser.fftSize = 512;
		analyser.smoothingTimeConstant = 0.78;
		this.eqNodes[this.eqNodes.length - 1].connect(analyser);
		this._analyserNode = analyser;
		return analyser;
	}

	public get eqEntryPoint() {
		return this.eqNodes[0];
	}
	//#endregion

	constructor() {
		super();
		this.workerClient = new AudioWorkerClient({
			onTaskStart: (type: AudioTaskType) =>
				globalStore.set(audioTaskStateAtom, { type, progress: 0 }),
			onTaskProgress: (progress: number) => {
				const current = globalStore.get(audioTaskStateAtom);
				if (current)
					globalStore.set(audioTaskStateAtom, { ...current, progress });
			},
			onTaskEnd: () => globalStore.set(audioTaskStateAtom, null),
			onError: (message: string) => globalStore.set(audioErrorAtom, message),
		});
		this.setupMediaSession();
		this.setupWakeListeners();
	}

	private handleWakeCheck = () => {
		const ctx = this._ctx;
		if (!ctx || this.recoverPromise) return;
		if ((ctx.state as string) === "interrupted") {
			this.contextNeedsRecovery = true;
		}
		if (this.contextNeedsRecovery || this.hasSleepGap(ctx)) {
			void this.recoverAudioContext().catch(() => {});
		} else {
			this.resetSleepBaseline(ctx);
		}
	};

	private setupWakeListeners() {
		if (typeof document !== "undefined") {
			document.addEventListener("visibilitychange", () => {
				if (document.visibilityState === "visible") {
					this.handleWakeCheck();
				}
			});
		}
		if (typeof window !== "undefined") {
			window.addEventListener("focus", this.handleWakeCheck);
			window.addEventListener("pageshow", this.handleWakeCheck);
		}
	}

	private setupMediaSession() {
		if (typeof navigator === "undefined" || !("mediaSession" in navigator))
			return;

		navigator.mediaSession.setActionHandler("play", () => {
			void this.resumeOrSeekMusic();
		});
		navigator.mediaSession.setActionHandler("pause", () => {
			this.pauseMusic();
		});
		navigator.mediaSession.setActionHandler("stop", () => {
			this.pauseMusic();
			this.seekMusic(0);
		});
		navigator.mediaSession.setActionHandler("seekto", (details) => {
			if (typeof details.seekTime === "number") {
				this.seekMusic(details.seekTime);
			}
		});
		navigator.mediaSession.setActionHandler("seekforward", (details) => {
			const offset = details.seekOffset || 5;
			this.seekMusic(this.musicCurrentTime + offset);
		});
		navigator.mediaSession.setActionHandler("seekbackward", (details) => {
			const offset = details.seekOffset || 5;
			this.seekMusic(this.musicCurrentTime - offset);
		});
	}

	public updateMediaSessionState() {
		if (typeof navigator === "undefined" || !("mediaSession" in navigator))
			return;
		navigator.mediaSession.playbackState = this.musicPlaying
			? "playing"
			: "paused";
		if (
			"setPositionState" in navigator.mediaSession &&
			this.musicDuration > 0
		) {
			try {
				navigator.mediaSession.setPositionState({
					duration: this.musicDuration,
					playbackRate: this._musicPlayBackRate,
					position: Math.min(
						this.musicDuration,
						Math.max(0, this.musicCurrentTime),
					),
				});
			} catch {}
		}
	}

	public musicBuffer: AudioBuffer | null = null;
	/** Raw parsed tags (title/artist/album included when present); music-metadata signals availability. */
	public musicMetadata: AudioMetadata | null = null;
	private node: AudioWorkletNode | null = null;
	private playerReady: Promise<void> | null = null;
	private loadGeneration = 0;
	private loadAbort: AbortController | null = null;
	private workletReady: Promise<void> | null = null;
	private wasmBytes: Promise<ArrayBuffer> | null = null;
	private musicClock = new PcmClock();
	private auditionClock = new PcmClock();
	private musicGeneration = 0;
	private auditionGeneration = 0;
	private playing = false;
	private auditionPlaying = false;
	private auditionEnd = 0;
	private musicEndReport: RenderReport | null = null;
	private auditionEndReport: RenderReport | null = null;
	private updateTimer: ReturnType<typeof setTimeout> | null = null;
	private pendingStarts = new Map<VoiceId, PendingStart>();
	private _musicPlayBackRate = 1;
	private _preservesPitch = true;
	private externalPlayback: {
		currentTime: number;
		playing: boolean;
		duration: number;
		rate: number;
		updatedAt: number;
	} | null = null;
	private externalControlHandlers: {
		onSeek?: (seconds: number) => void;
		onTogglePlay?: () => void;
	} | null = null;

	public setExternalPlaybackState(
		state: {
			currentTime: number;
			playing: boolean;
			duration: number;
			rate: number;
		} | null,
	) {
		const prevPlaying = this.externalPlayback?.playing ?? false;
		const prevDuration = this.externalPlayback?.duration ?? 0;
		this.externalPlayback = state ? { ...state, updatedAt: Date.now() } : null;
		if (!state) return;
		if (state.duration !== prevDuration) {
			this.dispatchEvent(new Event("music-load"));
		}
		if (state.playing && !prevPlaying) {
			this.dispatchEvent(new Event("music-resume"));
		} else if (!state.playing && prevPlaying) {
			this.dispatchEvent(new Event("music-pause"));
		}
		this.dispatchEvent(new Event("music-timeupdate"));
	}

	public setExternalControlHandlers(
		handlers: {
			onSeek?: (seconds: number) => void;
			onTogglePlay?: () => void;
		} | null,
	) {
		this.externalControlHandlers = handlers;
	}

	get musicLoaded() {
		return this.externalPlayback !== null || this.musicBuffer !== null;
	}
	get musicPlaying() {
		if (this.externalPlayback) return this.externalPlayback.playing;
		return this.playing && this.ctx.state === "running";
	}
	get musicDuration() {
		if (this.externalPlayback) return this.externalPlayback.duration;
		return this.musicBuffer?.duration ?? 0;
	}
	get musicCurrentTime() {
		if (this.externalPlayback) {
			if (!this.externalPlayback.playing) {
				return this.externalPlayback.currentTime;
			}
			const elapsed =
				((Date.now() - this.externalPlayback.updatedAt) / 1000) *
				this.externalPlayback.rate;
			const next = this.externalPlayback.currentTime + Math.max(0, elapsed);
			return this.externalPlayback.duration > 0
				? Math.min(this.externalPlayback.duration, next)
				: next;
		}
		if (!this.musicBuffer) return 0;
		return (
			this.musicClock.frameAt(
				this.audibleContextTime,
				this.musicBuffer.sampleRate,
			) / this.musicBuffer.sampleRate
		);
	}
	/** Compatibility name: interpolation occurs only inside confirmed rendered blocks. */
	get interpolatedCurrentTime() {
		return this.musicCurrentTime;
	}
	get musicPlayBackRate() {
		return this._musicPlayBackRate;
	}
	set musicPlayBackRate(value: number) {
		const rate = clampPlaybackRate(value);
		if (rate === this._musicPlayBackRate) return;
		this._musicPlayBackRate = rate;
		this.refreshVoices();
		this.updateMediaSessionState();
		this.dispatchEvent(new Event("music-playback-rate-change"));
	}
	get preservesPitch() {
		return this._preservesPitch;
	}
	set preservesPitch(value: boolean) {
		if (value === this._preservesPitch) return;
		this._preservesPitch = value;
		this.refreshVoices();
		this.dispatchEvent(new Event("music-preserves-pitch-change"));
	}
	get volume() {
		return this._volume;
	}
	set volume(value: number) {
		if (!Number.isFinite(value)) return;
		this._volume = Math.max(0, Math.min(1, value));
		this.gain.gain.value = this._volume;
		this.dispatchEvent(new Event("volume-change"));
	}
	get ctxCurrentTime() {
		return this.ctx.currentTime;
	}
	get ctxBaseLatency() {
		return this.ctx.baseLatency;
	}
	get ctxOutputLatency() {
		return this.ctx.outputLatency ?? 0;
	}
	private get audibleContextTime() {
		// getOutputTimestamp supplies the device's audible context time, including graph/device latency.
		const stamp = this.ctx.getOutputTimestamp?.();
		if (
			stamp &&
			typeof stamp.performanceTime === "number" &&
			Number.isFinite(stamp.performanceTime) &&
			stamp.performanceTime > 0 &&
			typeof stamp.contextTime === "number" &&
			Number.isFinite(stamp.contextTime) &&
			stamp.contextTime >= 0
		) {
			const perfDeltaMs = performance.now() - stamp.performanceTime;
			if (perfDeltaMs >= -500 && perfDeltaMs <= 2000) {
				const estimated = Math.min(
					this.ctx.currentTime,
					stamp.contextTime + Math.max(0, perfDeltaMs) / 1000,
				);
				const maxReasonableLatency = Math.max(
					1,
					this.ctxBaseLatency + this.ctxOutputLatency + 0.5,
				);
				if (this.ctx.currentTime - estimated <= maxReasonableLatency) {
					return estimated;
				}
			}
		}
		return Math.max(
			0,
			this.ctx.currentTime - this.ctxBaseLatency - this.ctxOutputLatency,
		);
	}

	private post(command: PlayerCommand) {
		this.node?.port.postMessage(command);
	}
	private clock(voice: VoiceId) {
		return voice === "music" ? this.musicClock : this.auditionClock;
	}
	private setVoice(
		voice: VoiceId,
		frame: number,
		playing: boolean,
		endFrame = this.musicBuffer?.length ?? 0,
		continuous = false,
	) {
		const generation =
			voice === "music" ? ++this.musicGeneration : ++this.auditionGeneration;
		this.cancelStart(voice);
		if (continuous) this.clock(voice).continueAs(generation);
		else this.clock(voice).reset(generation, frame);
		if (voice === "music") this.musicEndReport = null;
		else this.auditionEndReport = null;
		this.post({
			type: "voice",
			voice,
			state: {
				generation,
				frame,
				endFrame,
				playing,
				rate: this._musicPlayBackRate,
				preservesPitch: this._preservesPitch,
			},
		});
		return generation;
	}
	/**
	 * Speed or pitch mode changed. While playing, carry on from the last frame
	 * already sent to the device and keep the clock's history, so the audio in
	 * flight is neither replayed nor skipped.
	 */
	private refreshVoices() {
		if (!this.musicBuffer) return;
		const frame = this.playing
			? Math.round(this.musicClock.renderedFrame)
			: seekFrame(
					this.musicCurrentTime,
					this.musicBuffer.sampleRate,
					this.musicBuffer.length,
				);
		this.setVoice("music", frame, this.playing, undefined, this.playing);
		if (this.auditionPlaying) {
			this.setVoice(
				"audition",
				Math.round(this.auditionClock.renderedFrame),
				true,
				this.auditionEnd,
				true,
			);
		}
	}
	seekMusic(offset: number) {
		if (!this.musicBuffer) return;
		const frame = seekFrame(
			offset,
			this.musicBuffer.sampleRate,
			this.musicBuffer.length,
		);
		this.setVoice("music", frame, this.playing);
		this.updateMediaSessionState();
		this.dispatchEvent(new Event("music-seeked"));
	}

	private needsContextRecovery() {
		if (this.recoverPromise) return true;
		if (!this._ctx) return false;
		return (
			this.contextNeedsRecovery ||
			(this.musicBuffer !== null && !this.node) ||
			(this._ctx.state as string) === "interrupted" ||
			this.hasSleepGap(this._ctx)
		);
	}
	private async ensureHealthyContext() {
		if (this.recoverPromise) {
			await this.recoverPromise;
			return;
		}
		if (this.needsContextRecovery()) {
			await this.recoverAudioContext();
		}
	}
	private async resumeContext() {
		if (this.ctx.state !== "running") {
			await this.withTimeout(
				this.ctx.resume(),
				audioErrorMessage("contextStart"),
			);
		}
		if (this.ctx.state !== "running")
			throw new Error(audioErrorMessage("contextStart"));
	}
	resumeOrSeekMusic(offset?: number) {
		if (this.externalControlHandlers) {
			if (offset !== undefined) {
				this.externalControlHandlers.onSeek?.(offset);
			} else {
				this.externalControlHandlers.onTogglePlay?.();
			}
			return Promise.resolve();
		}
		return this.observePlayback(
			this.startMusic(offset ?? this.musicCurrentTime),
			"music",
		);
	}
	private async startMusic(offset: number, retried = false): Promise<void> {
		if (!this.musicBuffer)
			throw new Error(audioErrorMessage("noAudio"));
		if (this.needsContextRecovery()) {
			await this.ensureHealthyContext();
		}
		if (!this.musicBuffer || !this.node)
			throw new Error(audioErrorMessage("noAudio"));
		const load = this.loadGeneration;
		const request = this.musicGeneration;
		try {
			await this.resumeContext();
			if (this.playerReady)
				await this.withTimeout(
					this.playerReady,
					audioErrorMessage("workletInit"),
				);
			if (load !== this.loadGeneration || request !== this.musicGeneration)
				throw new DOMException("Playback replaced", "AbortError");
			const frame = replayFrame(
				seekFrame(offset, this.musicBuffer.sampleRate, this.musicBuffer.length),
				this.musicBuffer.sampleRate,
				this.musicBuffer.length,
			);
			const generation = this.setVoice("music", frame, true);
			this.updateMediaSessionState();
			this.dispatchEvent(new Event("music-seeked"));
			await this.waitForStart("music", generation);
		} catch (error) {
			const msg = error instanceof Error ? error.message : String(error);
			const isRecoverableWorkletFailure =
				msg === audioErrorMessage("workletInit") ||
				msg === audioErrorMessage("workletStart") ||
				(this._ctx?.state as string) === "interrupted";
			if (
				!retried &&
				isRecoverableWorkletFailure &&
				load === this.loadGeneration &&
				request === this.musicGeneration &&
				this.musicBuffer
			) {
				await this.recoverAudioContext();
				return this.startMusic(offset, true);
			}
			if (isRecoverableWorkletFailure) {
				this.contextNeedsRecovery = true;
			}
			throw error;
		}
	}
	play() {
		return this.resumeOrSeekMusic();
	}
	private observePlayback(operation: Promise<void>, voice: VoiceId) {
		const generation = this.loadGeneration;
		// UI event handlers can discard the promise; callers that await it still see rejection.
		void operation.catch((error: unknown) => {
			if (
				generation !== this.loadGeneration ||
				(error instanceof Error && error.name === "AbortError")
			)
				return;
			if (voice === "music") this.pauseMusic();
			else this.stopAudition();
			const msg = error instanceof Error ? error.message : String(error);
			if (
				msg === audioErrorMessage("noAudio") ||
				msg.includes("Please load an audio file first")
			) {
				return;
			}
			globalStore.set(audioErrorAtom, msg);
		});
		return operation;
	}
	private waitForStart(voice: VoiceId, generation: number) {
		return new Promise<void>((resolve, reject) => {
			const timer = setTimeout(() => {
				this.pendingStarts.delete(voice);
				if (voice === "music") this.pauseMusic();
				else this.stopAudition();
				reject(new Error(audioErrorMessage("workletStart")));
			}, 10000);
			this.pendingStarts.set(voice, { generation, resolve, reject, timer });
		});
	}
	private cancelStart(
		voice: VoiceId,
		error: Error = new DOMException("Playback cancelled", "AbortError"),
	) {
		const pending = this.pendingStarts.get(voice);
		if (!pending) return;
		clearTimeout(pending.timer);
		this.pendingStarts.delete(voice);
		pending.reject(error);
	}
	pauseMusic() {
		if (this.externalControlHandlers) {
			this.externalControlHandlers.onTogglePlay?.();
			return;
		}
		if (this.musicBuffer) {
			const frame = seekFrame(
				this.musicCurrentTime,
				this.musicBuffer.sampleRate,
				this.musicBuffer.length,
			);
			this.setVoice("music", frame, false);
		} else this.cancelStart("music");
		this.playing = false;
		this.stopAudition();
		this.stopUpdates();
		this.updateMediaSessionState();
		this.dispatchEvent(new Event("music-timeupdate"));
		this.dispatchEvent(new Event("music-pause"));
	}
	stopAudition() {
		this.setVoice("audition", 0, false);
		this.auditionPlaying = false;
		globalStore.set(auditionTimeAtom, null);
		if (!this.playing) this.stopUpdates();
	}
	auditionRange(start: number, end: number) {
		return this.observePlayback(this.startAudition(start, end), "audition");
	}
	private async startAudition(start: number, end: number) {
		if (!this.musicBuffer)
			throw new Error(audioErrorMessage("noAudio"));
		if (this.needsContextRecovery()) {
			await this.ensureHealthyContext();
		}
		if (!this.musicBuffer || !this.node)
			throw new Error(audioErrorMessage("noAudio"));
		const load = this.loadGeneration;
		this.stopAudition();
		const request = this.auditionGeneration;
		const startFrame = seekFrame(
			start,
			this.musicBuffer.sampleRate,
			this.musicBuffer.length,
		);
		const endFrame = seekFrame(
			end,
			this.musicBuffer.sampleRate,
			this.musicBuffer.length,
		);
		if (endFrame <= startFrame) return;
		await this.resumeContext();
		if (this.playerReady)
			await this.withTimeout(
				this.playerReady,
				audioErrorMessage("workletInit"),
			);
		if (load !== this.loadGeneration || request !== this.auditionGeneration)
			throw new DOMException("Audition replaced", "AbortError");
		this.auditionEnd = endFrame;
		const generation = this.setVoice("audition", startFrame, true, endFrame);
		await this.waitForStart("audition", generation);
	}

	private receiveReport(voice: VoiceId, report: RenderReport) {
		if (!this.clock(voice).push(report)) return;
		const pending = this.pendingStarts.get(voice);
		if (
			pending &&
			pending.generation === report.generation &&
			report.renderedFrames > 0
		) {
			clearTimeout(pending.timer);
			this.pendingStarts.delete(voice);
			if (voice === "music") {
				this.playing = true;
				this.updateMediaSessionState();
				this.dispatchEvent(new Event("music-resume"));
			} else this.auditionPlaying = true;
			pending.resolve();
			this.startUpdates();
		}
		if (report.ended) {
			if (voice === "music") this.musicEndReport = report;
			else this.auditionEndReport = report;
			this.startUpdates();
		}
	}
	private startUpdates() {
		if (this.updateTimer !== null) return;
		const tick = () => {
			this.updateTimer = null;
			if (this._ctx && !this.recoverPromise && this.hasSleepGap(this._ctx)) {
				void this.recoverAudioContext().catch(() => {});
				return;
			}
			if (this._ctx) this.resetSleepBaseline(this._ctx);
			const sampleRate = this.musicBuffer?.sampleRate ?? this.ctx.sampleRate;
			const audible = this.audibleContextTime;
			const hasEnded = (report: RenderReport | null) =>
				report &&
				audible >= report.contextTime + report.renderedFrames / sampleRate;
			if (hasEnded(this.musicEndReport)) {
				const report = this.musicEndReport;
				if (report)
					this.musicClock.reset(this.musicGeneration, report.endFrame);
				this.musicEndReport = null;
				this.playing = false;
				this.updateMediaSessionState();
				this.dispatchEvent(new Event("music-timeupdate"));
				this.dispatchEvent(new Event("music-pause"));
			} else if (this.playing)
				this.dispatchEvent(new Event("music-timeupdate"));
			if (hasEnded(this.auditionEndReport)) this.stopAudition();
			else if (this.auditionPlaying) {
				globalStore.set(
					auditionTimeAtom,
					this.auditionClock.frameAt(audible, sampleRate) / sampleRate,
				);
			}
			if (
				this.playing ||
				this.auditionPlaying ||
				this.musicEndReport ||
				this.auditionEndReport
			) {
				this.updateTimer = setTimeout(tick, 16);
			}
		};
		this.updateTimer = setTimeout(tick, 0);
	}
	private stopUpdates() {
		if (this.updateTimer !== null) clearTimeout(this.updateTimer);
		this.updateTimer = null;
	}

	private setEmbeddedCoverArt(coverUrl: string | null) {
		const previous = globalStore.get(audioCoverArtAtom);
		if (previous && previous !== coverUrl) URL.revokeObjectURL(previous);
		globalStore.set(audioCoverArtAtom, coverUrl);
	}
	unloadMusic() {
		++this.loadGeneration;
		this.loadAbort?.abort();
		this.loadAbort = null;
		this.pauseMusic();
		this.post({ type: "destroy" });
		this.node?.disconnect();
		if (this.node) this.node.port.close();
		this.node = null;
		this.playerReady = null;
		this.musicBuffer = null;
		this.musicMetadata = null;
		this.currentFile = null;
		this.musicClock.reset(++this.musicGeneration, 0);
		globalStore.set(audioBufferAtom, null);
		globalStore.set(loadedAudioAtom, new Blob([]));
		globalStore.set(loadedAudioFileNameAtom, null);
		globalStore.set(loadedAudioPathAtom, null);
		globalStore.set(audioTaskStateAtom, null);
		this.setEmbeddedCoverArt(null);
		this.updateMediaSessionState();
		this.dispatchEvent(new Event("music-unload"));
	}
	shutdown() {
		this.unloadMusic();
		this.disposeGraphNodes();
		this._ctx?.removeEventListener?.(
			"statechange",
			this.handleContextStateChange,
		);
		try {
			void this._ctx?.close?.();
		} catch {}
		this._ctx = null;
		this.workletReady = null;
		this.wasmBytes = null;
	}
	private withTimeout<T>(operation: Promise<T>, message: string): Promise<T> {
		return new Promise((resolve, reject) => {
			const timer = setTimeout(() => reject(new Error(message)), 10000);
			operation.then(
				(value) => {
					clearTimeout(timer);
					resolve(value);
				},
				(error) => {
					clearTimeout(timer);
					reject(error);
				},
			);
		});
	}
	private async prepareWorklet() {
		this.workletReady ??= this.ctx.audioWorklet
			.addModule(playerUrl)
			.catch((error) => {
				this.workletReady = null;
				throw error;
			});
		this.wasmBytes ??= fetch(wasmUrl)
			.then(async (response) => {
				if (!response.ok)
					throw new Error(`SoundTouch download failed: ${response.status}`);
				const bytes = await response.arrayBuffer();
				await WebAssembly.compile(bytes);
				return bytes;
			})
			.catch((error) => {
				this.wasmBytes = null;
				throw error;
			});
		const [, wasm] = await Promise.all([this.workletReady, this.wasmBytes]);
		return wasm;
	}

	public async recoverAudioContext(): Promise<void> {
		if (this.recoverPromise) return this.recoverPromise;
		const run = async () => {
			const oldCtx = this._ctx;
			if (!oldCtx) return;
			this.contextNeedsRecovery = false;
			this.contextInterrupted = false;

			const savedBuffer = this.musicBuffer;
			const savedMetadata = this.musicMetadata;
			const savedFile = this.currentFile;
			const savedTime = savedBuffer ? this.musicCurrentTime : 0;

			if (this.playing || this.pendingStarts.has("music")) {
				this.pauseMusic();
			} else if (this.auditionPlaying || this.pendingStarts.has("audition")) {
				this.stopAudition();
			}

			const generation = ++this.loadGeneration;
			this.loadAbort?.abort();
			this.loadAbort = null;

			this.post({ type: "destroy" });
			this.node?.disconnect();
			if (this.node) this.node.port.close();
			this.node = null;
			this.playerReady = null;

			this.disposeGraphNodes();
			oldCtx.removeEventListener?.("statechange", this.handleContextStateChange);
			try {
				await Promise.race([
					oldCtx.close?.() ?? Promise.resolve(),
					new Promise<void>((resolve) => setTimeout(resolve, 1500)),
				]);
			} catch {}
			if (this._ctx === oldCtx) {
				this._ctx = null;
				this.workletReady = null;
				this.wasmBytes = null;
			}

			if (!savedBuffer || this.loadGeneration !== generation) return;

			const abort = new AbortController();
			this.loadAbort = abort;
			const current = () =>
				this.loadGeneration === generation && !abort.signal.aborted;

			try {
				const wasm = await this.withTimeout(
					this.prepareWorklet(),
					audioErrorMessage("workletInit"),
				);
				if (!current()) return;

				const resampledBuffer = await resampleBufferIfNeeded(
					this.ctx,
					savedBuffer,
				);
				if (!current()) return;

				const mounted = this.mountWorkletNode(
					resampledBuffer,
					wasm,
					current,
					abort,
				);
				if (this.ctx.state === "running") {
					await this.withTimeout(
						mounted.ready,
						audioErrorMessage("workletInit"),
					);
				}
				if (!current()) {
					mounted.node.port.postMessage({ type: "destroy" });
					mounted.node.disconnect();
					mounted.node.port.close();
					return;
				}

				this.node = mounted.node;
				this.playerReady = mounted.ready;
				this.musicBuffer = resampledBuffer;
				if (resampledBuffer !== savedBuffer) {
					globalStore.set(audioBufferAtom, resampledBuffer);
				}
				this.musicMetadata = savedMetadata;
				this.currentFile = savedFile;
				const frame = seekFrame(
					savedTime,
					resampledBuffer.sampleRate,
					resampledBuffer.length,
				);
				this.musicClock.reset(++this.musicGeneration, frame);
				this.updateMediaSessionState();
				this.dispatchEvent(new Event("music-seeked"));
			} catch (error) {
				this.contextNeedsRecovery = true;
				throw error;
			}
		};
		this.recoverPromise = run().finally(() => {
			this.recoverPromise = null;
		});
		return this.recoverPromise;
	}

	public async recreateContext(): Promise<AudioContext> {
		this.unloadMusic();
		this.disposeGraphNodes();
		this._ctx?.removeEventListener?.(
			"statechange",
			this.handleContextStateChange,
		);
		try {
			await this._ctx?.close?.();
		} catch {}
		this._ctx = null;
		this.workletReady = null;
		this.wasmBytes = null;
		return this.ctx;
	}

	private mountWorkletNode(
		buffer: AudioBuffer,
		wasm: ArrayBuffer,
		current: () => boolean,
		abort: AbortController,
	) {
		const ownedNode = new AudioWorkletNode(this.ctx, "pcm-player", {
			numberOfInputs: 0,
			numberOfOutputs: 1,
			outputChannelCount: [buffer.numberOfChannels],
		});
		let rejectInit: ((error: Error) => void) | null = null;
		const ready = new Promise<void>((resolve, reject) => {
			rejectInit = reject;
			ownedNode.onprocessorerror = () => {
				const error = new Error("Audio worklet processor failed");
				reject(error);
				if (current() && this.node === ownedNode) this.failPlayback(error);
			};
			ownedNode.port.onmessage = (event: MessageEvent<PlayerEvent>) => {
				if (!current()) return;
				const message = event.data;
				if (message.type === "ready") resolve();
				else if (message.type === "error") {
					const error = new Error(message.message);
					reject(error);
					if (this.node === ownedNode) this.failPlayback(error);
				} else this.receiveReport(message.voice, message.report);
			};
		});
		// Chromium services worklet control messages only while the context runs.
		// Prepare a suspended song now; acknowledge DSP initialization on its first play.
		const cancelReady = () =>
			rejectInit?.(new DOMException("Audio load replaced", "AbortError"));
		abort.signal.addEventListener("abort", cancelReady, { once: true });
		void ready.then(
			() => abort.signal.removeEventListener("abort", cancelReady),
			() => abort.signal.removeEventListener("abort", cancelReady),
		);
		ownedNode.connect(this.eqEntryPoint);
		// Transfer one copy; neither structured cloning nor audition duplicates the full PCM.
		const channels = Array.from(
			{ length: buffer.numberOfChannels },
			(_, channel) => buffer.getChannelData(channel).slice(),
		);
		// Compiled WASM modules do not reliably deserialize in Chromium AudioWorklet.
		const command: PlayerCommand = { type: "init", channels, wasm };
		ownedNode.port.postMessage(
			command,
			channels.map((channel) => channel.buffer),
		);
		return {
			node: ownedNode,
			ready,
			rejectInit: (error: Error) => rejectInit?.(error),
		};
	}
	async shiftMusic(offsetSeconds: number): Promise<AudioBuffer | null> {
		if (!this.musicBuffer || offsetSeconds === 0) return this.musicBuffer;
		const shifted = shiftAudioBufferStart(
			this.ctx,
			this.musicBuffer,
			offsetSeconds,
		);
		if (shifted === this.musicBuffer) return this.musicBuffer;

		const wasPlaying = this.playing;
		const prevTime = this.musicCurrentTime;
		const nextTime = Math.max(
			0,
			Math.min(shifted.duration, prevTime + offsetSeconds),
		);

		this.pauseMusic();
		this.stopAudition();

		const generation = ++this.loadGeneration;
		this.loadAbort?.abort();
		const abort = new AbortController();
		this.loadAbort = abort;
		const current = () =>
			this.loadGeneration === generation && !abort.signal.aborted;

		this.post({ type: "destroy" });
		this.node?.disconnect();
		if (this.node) this.node.port.close();
		this.node = null;
		this.playerReady = null;

		const wasm = await this.withTimeout(
			this.prepareWorklet(),
			audioErrorMessage("workletInit"),
		);
		if (!current()) return this.musicBuffer;

		const mounted = this.mountWorkletNode(shifted, wasm, current, abort);
		if (this.ctx.state === "running") {
			await this.withTimeout(mounted.ready, audioErrorMessage("workletInit"));
		}
		if (!current()) {
			mounted.node.port.postMessage({ type: "destroy" });
			mounted.node.disconnect();
			mounted.node.port.close();
			return this.musicBuffer;
		}

		this.node = mounted.node;
		this.playerReady = mounted.ready;
		this.musicBuffer = shifted;
		const nextFrame = seekFrame(nextTime, shifted.sampleRate, shifted.length);
		this.musicClock.reset(++this.musicGeneration, nextFrame);
		globalStore.set(audioBufferAtom, shifted);
		this.updateMediaSessionState();
		this.dispatchEvent(new Event("music-load"));

		if (wasPlaying) {
			await this.startMusic(nextTime);
		} else {
			this.dispatchEvent(new Event("music-seeked"));
		}
		return shifted;
	}
	async loadMusic(src: Blob): Promise<AudioBuffer> {
		this.unloadMusic();
		if (src instanceof File) {
			this.currentFile = src;
			globalStore.set(loadedAudioFileNameAtom, src.name);
			if ((src as any).path) {
				globalStore.set(loadedAudioPathAtom, (src as any).path);
			}
			void saveAudioToCache({
				fileName: src.name,
				path: (src as any).path || undefined,
				blob: src,
			}).catch(() => {});
			if ((src as any).isAutoDownloaded) {
				const downloadFolder = globalStore.get(audioDownloadFolderAtom);
				if (downloadFolder) {
					void saveDownloadedAudioToFolder(src, downloadFolder);
				}
			}
		}
		const generation = this.loadGeneration;
		const abort = new AbortController();
		this.loadAbort = abort;
		const current = () =>
			generation === this.loadGeneration && !abort.signal.aborted;
		const assertCurrent = () => {
			if (!current())
				throw new DOMException("Audio load replaced", "AbortError");
		};
		globalStore.set(audioErrorAtom, null);
		globalStore.set(audioTaskStateAtom, { type: "LOADING", progress: 0 });
		this.dispatchEvent(new Event("music-loading"));
		void this.workerClient
			.readMetadata(src)
			.then((metadata) => {
				if (!current()) {
					if (metadata.coverUrl) URL.revokeObjectURL(metadata.coverUrl);
					return;
				}
				this.musicMetadata = metadata;
				this.setEmbeddedCoverArt(metadata.coverUrl ?? null);
				this.dispatchEvent(new Event("music-metadata"));
			})
			.catch(() => {
				/* Tag-less files remain playable. */
			});
		let node: AudioWorkletNode | null = null;
		let rejectInit: ((error: Error) => void) | null = null;
		const operation = async () => {
			let buffer: AudioBuffer;
			const bytes = await src.arrayBuffer();
			assertCurrent();
			try {
				buffer = await this.ctx.decodeAudioData(bytes);
			} catch {
				assertCurrent();
				const wav = await this.workerClient.transcodeToWav(src, current);
				assertCurrent();
				const wavBytes = await wav.arrayBuffer();
				assertCurrent();
				buffer = await this.ctx.decodeAudioData(wavBytes);
			}
			assertCurrent();
			buffer = await resampleBufferIfNeeded(this.ctx, buffer);
			assertCurrent();
			const wasm = await this.withTimeout(
				this.prepareWorklet(),
				audioErrorMessage("workletInit"),
			);
			assertCurrent();
			const mounted = this.mountWorkletNode(buffer, wasm, current, abort);
			node = mounted.node;
			rejectInit = mounted.rejectInit;
			const ownedNode = mounted.node;
			const ready = mounted.ready;
			if (this.ctx.state === "running") {
				await this.withTimeout(ready, audioErrorMessage("workletInit"));
			}
			assertCurrent();
			this.node = ownedNode;
			this.playerReady = ready;
			this.musicBuffer = buffer;
			globalStore.set(audioBufferAtom, buffer);
			globalStore.set(loadedAudioAtom, src);
			globalStore.set(audioTaskStateAtom, null);
			this.updateMediaSessionState();
			this.dispatchEvent(new Event("music-load"));
			return buffer;
		};
		return new Promise<AudioBuffer>((resolve, reject) => {
			const cancel = () => {
				const error = new DOMException("Audio load replaced", "AbortError");
				rejectInit?.(error);
				if (node) {
					node.port.postMessage({ type: "destroy" });
					node.disconnect();
					node.port.close();
				}
				reject(error);
			};
			abort.signal.addEventListener("abort", cancel, { once: true });
			operation()
				.then(resolve, (error) => {
					if (node) {
						node.port.postMessage({ type: "destroy" });
						node.disconnect();
						node.port.close();
					}
					if (current()) {
						this.node = null;
						globalStore.set(audioTaskStateAtom, null);
						globalStore.set(
							audioErrorAtom,
							error instanceof Error ? error.message : String(error),
						);
						this.dispatchEvent(new Event("music-load-error"));
						// Failed sessions no longer own pending metadata/fallback callbacks.
						abort.signal.removeEventListener("abort", cancel);
						abort.abort();
					}
					reject(error);
				})
				.finally(() => abort.signal.removeEventListener("abort", cancel));
		});
	}
	private failPlayback(error: Error) {
		this.cancelStart("music", error);
		this.cancelStart("audition", error);
		this.unloadMusic();
		globalStore.set(audioErrorAtom, error.message);
		this.dispatchEvent(new Event("music-load-error"));
	}
	async playSound(
		audioBuffer: AudioBuffer,
		when?: number,
		offset?: number,
		duration?: number,
	) {
		await this.resumeContext();
		const source = this.ctx.createBufferSource();
		source.buffer = audioBuffer;
		source.connect(this.eqEntryPoint);
		source.start(when, offset, duration);
		source.addEventListener("ended", () => source.disconnect());
	}
	async playNode(node: AudioScheduledSourceNode, when?: number, stop?: number) {
		await this.resumeContext();
		node.connect(this.eqEntryPoint);
		node.start(when);
		node.addEventListener("ended", () => node.disconnect());
		if (stop) node.stop(stop);
	}
	decodeAudioData(
		audioData: ArrayBuffer,
		successCallback?: DecodeSuccessCallback | null,
		errorCallback?: DecodeErrorCallback | null,
	): Promise<AudioBuffer> {
		return this.ctx.decodeAudioData(audioData, successCallback, errorCallback);
	}
}

export const audioEngine = new AudioEngine();
