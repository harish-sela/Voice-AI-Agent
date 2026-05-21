"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";

type ConnectionState = "connecting" | "connected" | "disconnected" | "error";
type Language = "en" | "hi" | "ta";

interface BrowserSpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  item(index: number): { transcript: string };
  [index: number]: { transcript: string };
}

interface BrowserSpeechRecognitionEvent {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    item(index: number): BrowserSpeechRecognitionResult;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  start(): void;
  stop(): void;
}

interface BrowserSpeechRecognitionConstructor {
  new (): BrowserSpeechRecognition;
}

declare global {
  interface Window {
    SpeechRecognition?: BrowserSpeechRecognitionConstructor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
  }
}

interface HealthResponse {
  status: string;
  dependencies?: Record<string, { status: string; latencyMs?: number; error?: string }>;
}

interface AiDonePayload {
  sessionId: string;
  transcript: string;
  language: Language;
  responseText: string;
  toolCalls: string[];
  tts?: {
    audioUrl: string;
    contentType: string;
  };
  latency?: Record<string, number>;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  audioUrl?: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "http://localhost:4000";

const quickPrompts = [
  "I want to book an appointment tomorrow morning.",
  "Can you reschedule my cardiology appointment to Friday evening?",
  "Mujhe kal subah doctor ka appointment chahiye.",
  "நாளை காலை மருத்துவரை பார்க்க நேரம் வேண்டும்.",
];

const languageLabels: Record<Language, string> = {
  en: "English",
  hi: "Hindi",
  ta: "Tamil",
};

export default function Home() {
  const [socketState, setSocketState] = useState<ConnectionState>("connecting");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [language, setLanguage] = useState<Language>("en");
  const [patientName, setPatientName] = useState("Demo Patient");
  const [transcript, setTranscript] = useState("I want to book an appointment tomorrow morning.");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streamingText, setStreamingText] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  const [sessionId, setSessionId] = useState("session-loading");
  const [lastLatency, setLastLatency] = useState<Record<string, number> | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const speechRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    const existing = window.sessionStorage.getItem("voice-ai-session-id");
    if (existing) {
      setSessionId(existing);
      setIsMounted(true);
      return;
    }

    const next = crypto.randomUUID();
    window.sessionStorage.setItem("voice-ai-session-id", next);
    setSessionId(next);
    setIsMounted(true);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadHealth() {
      try {
        const response = await fetch(`${API_URL}/api/health`);
        const payload = (await response.json()) as HealthResponse;
        if (!cancelled) {
          setHealth(payload);
          setHealthError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setHealthError(err instanceof Error ? err.message : "Unable to load backend health.");
        }
      }
    }

    loadHealth();
    const timer = window.setInterval(loadHealth, 10000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const socket = io(WS_URL, {
      path: "/ws/socket.io",
      transports: ["websocket"],
    });

    socketRef.current = socket;
    setSocketState("connecting");

    socket.on("connect", () => {
      setSocketState("connected");
      setError(null);
    });

    socket.on("disconnect", () => {
      setSocketState("disconnected");
      setBusy(false);
    });

    socket.on("connect_error", () => {
      setSocketState("error");
      setError("Could not connect to the backend WebSocket.");
      setBusy(false);
    });

    socket.on("ai:start", () => {
      setBusy(true);
      setStreamingText("");
    });

    socket.on("ai:response:chunk", (payload: { text?: string }) => {
      setStreamingText((current) => `${current}${payload.text ?? ""}`);
    });

    socket.on("ai:tts", (payload: { tts?: { audioUrl?: string } }) => {
      if (!payload.tts?.audioUrl) return;
      setMessages((items) => {
        const latestIndex = items.findLastIndex((item) => item.role === "assistant");
        if (latestIndex === -1) return items;
        return items.map((item, index) =>
          index === latestIndex ? { ...item, audioUrl: payload.tts?.audioUrl } : item,
        );
      });
    });

    socket.on("ai:done", (payload: AiDonePayload) => {
      setBusy(false);
      setStreamingText("");
      setLastLatency(payload.latency ?? null);
      setMessages((items) => {
        const shouldAddTranscript =
          payload.transcript &&
          items[items.length - 1]?.text !== payload.transcript;

        return [
          ...items,
          ...(shouldAddTranscript
            ? [
                {
                  id: `user-${payload.sessionId}-${Date.now()}`,
                  role: "user" as const,
                  text: payload.transcript,
                },
              ]
            : []),
          {
            id: `${payload.sessionId}-${Date.now()}`,
            role: "assistant",
            text: payload.responseText,
            audioUrl: payload.tts?.audioUrl,
          },
        ];
      });
    });

    socket.on("ai:error", (payload: { message?: string }) => {
      setBusy(false);
      setStreamingText("");
      setError(payload.message ?? "AI request failed.");
    });

    return () => {
      socket.removeAllListeners();
      socket.close();
    };
  }, []);

  async function startRecording() {
    if (startBrowserSpeechRecognition()) return;

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Voice recording is not supported in this browser.");
      return;
    }

    if (!socketRef.current?.connected) {
      setError("WebSocket is not connected yet.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const mimeType = pickSupportedMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };

      recorder.onstop = async () => {
        setRecording(false);
        stopTracks();

        try {
          const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || "audio/webm" });
          const audioBase64 = await blobToBase64(blob);
          sendAudio(audioBase64, blob.type || "audio/webm");
        } catch (err) {
          setError(err instanceof Error ? err.message : "Unable to process microphone audio.");
        }
      };

      mediaStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setError(null);
    } catch (err) {
      stopTracks();
      setRecording(false);
      setError(err instanceof Error ? err.message : "Microphone permission was denied.");
    }
  }

  function stopRecording() {
    if (speechRecognitionRef.current) {
      speechRecognitionRef.current.stop();
      speechRecognitionRef.current = null;
      return;
    }

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
      return;
    }

    stopTracks();
    setRecording(false);
  }

  function stopTracks() {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
    mediaRecorderRef.current = null;
  }

  function sendAudio(audioBase64: string, contentType: string) {
    const socket = socketRef.current;
    if (!socket?.connected) {
      setError("WebSocket is not connected yet.");
      return;
    }

    const normalizedContentType = normalizeAudioContentType(contentType);

    socket.emit("audio", {
      sessionId,
      audioBase64,
      contentType: normalizedContentType,
      fileName: fileNameForAudioType(normalizedContentType),
      language,
      patient: {
        patientId: "browser-demo",
        patientName,
      },
    });
  }

  function startBrowserSpeechRecognition() {
    const SpeechRecognition =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;

    if (!SpeechRecognition) return false;

    if (!socketRef.current?.connected) {
      setError("WebSocket is not connected yet.");
      return true;
    }

    const recognition = new SpeechRecognition();
    let finalTranscript = "";

    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = languageToSpeechLocale(language);

    recognition.onresult = (event) => {
      let interimTranscript = "";

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const text = result[0]?.transcript ?? "";

        if (result.isFinal) {
          finalTranscript += text;
        } else {
          interimTranscript += text;
        }
      }

      setTranscript(`${finalTranscript}${interimTranscript}`.trim());
    };

    recognition.onerror = (event) => {
      setRecording(false);
      speechRecognitionRef.current = null;
      setError(
        `Browser speech recognition failed${event.error ? `: ${event.error}` : ""}.`,
      );
    };

    recognition.onend = () => {
      setRecording(false);
      speechRecognitionRef.current = null;

      const text = finalTranscript.trim();
      if (text) sendTranscript(text);
    };

    speechRecognitionRef.current = recognition;
    setRecording(true);
    setError(null);
    recognition.start();

    return true;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const text = transcript.trim();
    if (!text || busy || !isMounted) return;

    sendTranscript(text);
    setTranscript("");
  }

  function sendTranscript(text: string) {
    const socket = socketRef.current;
    if (!socket?.connected) {
      setError("WebSocket is not connected yet.");
      return;
    }

    setError(null);
    setMessages((items) => [
      ...items,
      {
        id: `user-${Date.now()}`,
        role: "user",
        text,
      },
    ]);

    socket.emit("transcript", {
      sessionId,
      transcript: text,
      language,
      patient: {
        patientId: "browser-demo",
        patientName,
      },
    });
  }

  const dependencies = health?.dependencies ? Object.entries(health.dependencies) : [];
  const visibleSessionId = isMounted ? sessionId.slice(0, 8) : "loading";
  const totalLatency = lastLatency
    ? Object.values(lastLatency).reduce((total, value) => total + value, 0)
    : null;

  return (
    <main className="min-h-screen bg-[#f6fbfa] text-zinc-950">
      <section className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
        <header className="overflow-hidden rounded-lg border border-teal-100 bg-white shadow-sm">
          <div className="h-1.5 bg-gradient-to-r from-teal-500 via-cyan-500 to-emerald-500" />
          <div className="flex flex-col gap-5 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-teal-700">
                Real-time clinical voice desk
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
                Appointment booking AI agent
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
                Run a multilingual appointment conversation, capture voice or typed transcript, and watch backend health
                and latency in one operator view.
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3 lg:w-[430px]">
              <MetricCard label="Socket" value={socketState} tone={socketState === "connected" ? "good" : "warn"} />
              <MetricCard
                label="API"
                value={health?.status ?? (healthError ? "error" : "checking")}
                tone={health?.status === "ok" ? "good" : health?.status === "degraded" ? "warn" : "bad"}
              />
              <MetricCard
                label="Response"
                value={totalLatency === null ? "pending" : `${totalLatency}ms`}
                tone={totalLatency !== null && totalLatency <= 450 ? "good" : "warn"}
              />
            </div>
          </div>
        </header>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section className="overflow-hidden rounded-lg border border-teal-100 bg-white shadow-sm">
            <div className="border-b border-zinc-100 p-4">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold">Live Conversation</h2>
                    {recording ? <span className="recording-badge">Listening</span> : null}
                    {busy ? <span className="rounded-full bg-cyan-50 px-2.5 py-1 text-xs font-semibold text-cyan-700">Thinking</span> : null}
                  </div>
                  <p className="mt-1 text-sm text-zinc-500" suppressHydrationWarning>
                    Session {visibleSessionId} · {languageLabels[language]}
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-[150px_minmax(180px,1fr)] xl:w-[420px]">
                  <label className="sr-only" htmlFor="language">
                    Language
                  </label>
                  <select
                    id="language"
                    value={language}
                    onChange={(event) => setLanguage(event.target.value as Language)}
                    className="h-11 rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                  >
                    <option value="en">English</option>
                    <option value="hi">Hindi</option>
                    <option value="ta">Tamil</option>
                  </select>
                  <label className="sr-only" htmlFor="patient">
                    Patient name
                  </label>
                  <input
                    id="patient"
                    value={patientName}
                    onChange={(event) => setPatientName(event.target.value)}
                    className="h-11 rounded-md border border-zinc-200 px-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                    placeholder="Patient name"
                  />
                </div>
              </div>
            </div>

            <div className="grid min-h-[560px] lg:grid-cols-[minmax(0,1fr)_250px]">
              <div className="flex min-h-[560px] flex-col bg-gradient-to-b from-white to-[#f8fcfb]">
                <div className="flex-1 space-y-4 overflow-y-auto p-4">
                  {messages.length === 0 && !streamingText ? (
                    <div className="flex min-h-80 items-center justify-center">
                      <div className="max-w-sm text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-2xl text-teal-700">
                          ●
                        </div>
                        <h3 className="mt-4 text-base font-semibold">Ready for a patient request</h3>
                        <p className="mt-2 text-sm leading-6 text-zinc-500">
                          Use the microphone or pick a quick prompt to start booking, rescheduling, or cancelling an
                          appointment.
                        </p>
                      </div>
                    </div>
                  ) : null}
                  {messages.map((message) => (
                    <article
                      key={message.id}
                      className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      {message.role === "assistant" ? <Avatar label="AI" /> : null}
                      <div
                        className={`max-w-[86%] rounded-lg px-4 py-3 text-sm leading-6 shadow-sm ${
                          message.role === "user"
                            ? "bg-teal-600 text-white"
                            : "border border-zinc-100 bg-white text-zinc-800"
                        }`}
                      >
                        <p className="mb-1 text-xs font-semibold opacity-75">
                          {message.role === "user" ? patientName || "Patient" : "Assistant"}
                        </p>
                        <div>{message.text}</div>
                        {message.audioUrl ? <audio className="mt-3 w-full" src={message.audioUrl} controls /> : null}
                      </div>
                      {message.role === "user" ? <Avatar label="PT" /> : null}
                    </article>
                  ))}
                  {streamingText ? (
                    <article className="flex gap-3">
                      <Avatar label="AI" />
                      <div className="max-w-[86%] rounded-lg border border-zinc-100 bg-white px-4 py-3 text-sm leading-6 text-zinc-800 shadow-sm">
                        <p className="mb-1 text-xs font-semibold text-zinc-500">Assistant</p>
                        {streamingText}
                      </div>
                    </article>
                  ) : null}
                </div>

                <form onSubmit={handleSubmit} className="border-t border-zinc-100 bg-white p-4">
                  <div className="mb-3 flex flex-wrap gap-2">
                    {quickPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => setTranscript(prompt)}
                        className="rounded-full border border-teal-100 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 transition hover:border-teal-300 hover:bg-teal-100"
                      >
                        {prompt.length > 48 ? `${prompt.slice(0, 48)}...` : prompt}
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={transcript}
                    onChange={(event) => setTranscript(event.target.value)}
                    className="min-h-24 w-full resize-y rounded-md border border-zinc-200 p-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                    placeholder="Type what the patient says..."
                  />
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-sm text-zinc-500">
                      {busy ? "Assistant is responding..." : recording ? "Listening through browser speech recognition..." : "Backend events: transcript or audio"}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy || socketState !== "connected" || !isMounted}
                        onClick={recording ? stopRecording : startRecording}
                        className={`h-11 rounded-md px-5 text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:shadow-none ${
                          recording ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700"
                        }`}
                      >
                        {recording ? "Stop voice" : "Record voice"}
                      </button>
                      <button
                        type="submit"
                        disabled={busy || socketState !== "connected" || !isMounted}
                        className="h-11 rounded-md bg-teal-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:shadow-none"
                      >
                        {busy ? "Sending..." : "Send transcript"}
                      </button>
                    </div>
                  </div>
                  {error ? <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
                </form>
              </div>

              <div className="border-t border-zinc-100 bg-[#fbfefd] p-4 lg:border-l lg:border-t-0">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Demo Flow</h3>
                <div className="mt-4 space-y-3">
                  <FlowStep active={messages.length === 0} title="Capture request" text="Voice or transcript input from patient." />
                  <FlowStep active={busy} title="Reason + call tools" text="Backend orchestrates memory, schedule checks, and response." />
                  <FlowStep active={messages.some((message) => message.role === "assistant")} title="Reply with audio" text="Assistant text is returned with optional TTS playback." />
                </div>
              </div>
            </div>
          </section>

          <aside className="space-y-5">
            <section className="rounded-lg border border-teal-100 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">Service Health</h2>
                <StatusPill label="API" value={health?.status ?? (healthError ? "error" : "checking")} />
              </div>
              {healthError ? <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{healthError}</p> : null}
              <div className="mt-4 space-y-3">
                {dependencies.map(([name, dependency]) => (
                  <div key={name} className="rounded-md border border-zinc-100 bg-[#fbfefd] px-3 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold capitalize">{name}</div>
                        {dependency.error ? <div className="mt-1 text-xs leading-5 text-red-600">{dependency.error}</div> : null}
                      </div>
                      <div className="text-right">
                        <StatusDot value={dependency.status} />
                        {typeof dependency.latencyMs === "number" ? (
                          <div className="mt-1 text-xs text-zinc-500">{dependency.latencyMs}ms</div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-lg border border-teal-100 bg-white p-4 shadow-sm">
              <h2 className="text-lg font-semibold">Latency Breakdown</h2>
              <p className="mt-1 text-sm text-zinc-500">Target: first response under 450ms after speech end.</p>
              <div className="mt-4 space-y-3">
                {lastLatency ? (
                  Object.entries(lastLatency).map(([name, value]) => (
                    <div key={name}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="capitalize text-zinc-600">{name}</span>
                        <span className="font-semibold">{value}ms</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
                        <div className="h-full rounded-full bg-teal-500" style={{ width: `${Math.min((value / 450) * 100, 100)}%` }} />
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-md bg-zinc-50 px-3 py-4 text-sm text-zinc-500">
                    Send a request to populate latency telemetry.
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-lg border border-teal-100 bg-white p-4 shadow-sm">
              <h2 className="text-lg font-semibold">Useful URLs</h2>
              <div className="mt-4 grid gap-2 text-sm">
                <a className="rounded-md border border-zinc-100 px-3 py-2 font-medium text-teal-700 transition hover:border-teal-200 hover:bg-teal-50" href={`${API_URL}/`}>
                  Backend root
                </a>
                <a className="rounded-md border border-zinc-100 px-3 py-2 font-medium text-teal-700 transition hover:border-teal-200 hover:bg-teal-50" href={`${API_URL}/api/health`}>
                  Backend health
                </a>
                <a className="rounded-md border border-zinc-100 px-3 py-2 font-medium text-teal-700 transition hover:border-teal-200 hover:bg-teal-50" href="http://127.0.0.1:8088/health">
                  AI service health
                </a>
              </div>
            </section>
          </aside>
        </div>
      </section>
    </main>
  );
}

function pickSupportedMimeType() {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];

  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

function normalizeAudioContentType(contentType: string) {
  return contentType.split(";", 1)[0].trim().toLowerCase() || "audio/webm";
}

function fileNameForAudioType(contentType: string) {
  if (contentType.includes("mp4")) return "recording.mp4";
  if (contentType.includes("ogg")) return "recording.ogg";
  if (contentType.includes("mpeg")) return "recording.mp3";
  if (contentType.includes("wav")) return "recording.wav";
  return "recording.webm";
}

function languageToSpeechLocale(language: Language) {
  if (language === "hi") return "hi-IN";
  if (language === "ta") return "ta-IN";
  return "en-IN";
}

function MetricCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "good" | "warn" | "bad";
}) {
  const styles = {
    good: "border-emerald-100 bg-emerald-50 text-emerald-800",
    warn: "border-amber-100 bg-amber-50 text-amber-800",
    bad: "border-red-100 bg-red-50 text-red-800",
  };

  return (
    <div className={`rounded-lg border px-3 py-2 ${styles[tone]}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-75">{label}</p>
      <p className="mt-1 truncate text-sm font-bold">{value}</p>
    </div>
  );
}

function Avatar({ label }: { label: string }) {
  return (
    <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-bold text-white">
      {label}
    </div>
  );
}

function FlowStep({ active, title, text }: { active: boolean; title: string; text: string }) {
  return (
    <div className={`rounded-md border px-3 py-3 ${active ? "border-teal-200 bg-teal-50" : "border-zinc-100 bg-white"}`}>
      <div className="flex items-center gap-2">
        <span className={`h-2.5 w-2.5 rounded-full ${active ? "bg-teal-500" : "bg-zinc-300"}`} />
        <h4 className="text-sm font-semibold">{title}</h4>
      </div>
      <p className="mt-2 text-xs leading-5 text-zinc-500">{text}</p>
    </div>
  );
}

function blobToBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Unable to read audio."));
        return;
      }
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = () => reject(reader.error ?? new Error("Unable to read audio."));
    reader.readAsDataURL(blob);
  });
}

function StatusPill({ label, value }: { label: string; value: string }) {
  const ok = value === "ok" || value === "connected";
  const pending = value === "connecting" || value === "checking";

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${
        ok
          ? "bg-emerald-100 text-emerald-700"
          : pending
            ? "bg-amber-100 text-amber-700"
            : "bg-red-100 text-red-700"
      }`}
    >
      {label}: {value}
    </span>
  );
}

function StatusDot({ value }: { value: string }) {
  const color = value === "ok" ? "bg-emerald-500" : value === "degraded" ? "bg-amber-500" : "bg-red-500";

  return (
    <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
      <span className={`h-2.5 w-2.5 rounded-full ${color}`} />
      {value}
    </span>
  );
}
