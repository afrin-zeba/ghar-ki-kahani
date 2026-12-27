import { useEffect, useRef, useState } from "react";

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Records from the microphone until stop() or the limit, then hands over the sound. The microphone is let go afterwards, also when the page is left. */
export function useMic(limit: number, take: (sound: Blob, seconds: number) => void, onLevel?: (level?: number) => void) {
  const [state, setState] = useState<"idle" | "asking" | "recording">("idle");
  const [seconds, setSeconds] = useState(0);
  const [problem, setProblem] = useState("");
  const finish = useRef(() => {});
  const gone = useRef(false);

  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; finish.current(); };
  }, []);

  const record = async () => {
    setProblem("");
    setState("asking");
    let mic: MediaStream;
    try {
      mic = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      const name = (e as Error).name;
      setState("idle");
      setProblem(name === "NotAllowedError" ? "The microphone is blocked. Allow it in your browser’s site settings, then try again."
        : name === "NotFoundError" ? "No microphone was found. Connect one and try again."
        : "The microphone could not start. Close other apps that use it and try again.");
      return;
    }
    if (gone.current) return mic.getTracks().forEach((t) => t.stop());

    const type = ["audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t));
    const recorder = new MediaRecorder(mic, type ? { mimeType: type, audioBitsPerSecond: 32_000 } : undefined);
    const parts: Blob[] = [];
    const context = new AudioContext();
    const meter = context.createAnalyser();
    meter.fftSize = 512;
    context.createMediaStreamSource(mic).connect(meter);
    const wave = new Float32Array(meter.fftSize);
    const began = performance.now();
    let level = 0, frame = 0;
    const tick = () => {
      meter.getFloatTimeDomainData(wave);
      const loud = Math.min(1, Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length) * 7);
      level += (loud - level) * (loud > level ? 0.35 : 0.08);
      onLevel?.(level);
      frame = requestAnimationFrame(tick);
    };
    // A timer, not the animation frame, so the limit also holds in a background tab.
    const timer = setInterval(() => {
      const s = Math.floor((performance.now() - began) / 1000);
      setSeconds(s);
      if (s >= limit) finish.current();
    }, 250);
    finish.current = () => { if (recorder.state !== "inactive") recorder.stop(); };
    recorder.ondataavailable = (e) => parts.push(e.data);
    recorder.onstop = () => {
      cancelAnimationFrame(frame);
      clearInterval(timer);
      mic.getTracks().forEach((t) => t.stop());
      context.close();
      onLevel?.();
      if (gone.current) return;
      take(new Blob(parts, { type: recorder.mimeType }), Math.max(1, Math.min(limit, Math.round((performance.now() - began) / 1000))));
      setState("idle");
    };
    setSeconds(0);
    recorder.start(1000);
    setState("recording");
    tick();
  };

  return { state, seconds, problem, record, stop: () => finish.current() };
}
