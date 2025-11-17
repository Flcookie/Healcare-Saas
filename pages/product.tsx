"use client";
import { EventSourceMessage } from "@microsoft/fetch-event-source";
import { useState, FormEvent } from "react";
import { useAuth } from "@clerk/nextjs";
import DatePicker from "react-datepicker";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { fetchEventSource } from "@microsoft/fetch-event-source";
import { Protect, PricingTable, UserButton } from "@clerk/nextjs";

export default function Product() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
      <div className="absolute top-4 right-4">
        <UserButton showName={true} />
      </div>

      <Protect
        plan="premium_subscription"
        fallback={
          <div className="container mx-auto px-4 py-12">
            <header className="text-center mb-12">
              <h1 className="text-5xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-4">
                Healthcare Professional Plan
              </h1>
              <p className="text-gray-600 dark:text-gray-400 text-lg mb-8">
                Streamline your patient consultations with AI-powered summaries
              </p>
            </header>
            <div className="max-w-4xl mx-auto">
              <PricingTable />
            </div>
          </div>
        }
      >
        <ConsultationForm />
      </Protect>
    </main>
  );
}

/* ---------------------- MAIN FORM COMPONENT ---------------------- */

function ConsultationForm() {
  const { getToken } = useAuth();

  const [patientName, setPatientName] = useState("");
  const [visitDate, setVisitDate] = useState<Date | null>(new Date());
  const [notes, setNotes] = useState("");

  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);

  // AUDIO STATES
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [transcript, setTranscript] = useState("");
  const [transcribing, setTranscribing] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  /* ---------------------- SUMMARIZATION SUBMIT ---------------------- */

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setOutput("");
    setLoading(true);

    const jwt = await getToken();
    if (!jwt) {
      setOutput("Authentication required.");
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let buffer = "";

    await fetchEventSource("/api", {
      signal: controller.signal,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${jwt}`,
      },
      body: JSON.stringify({
        patient_name: patientName,
        date_of_visit: visitDate?.toISOString().slice(0, 10),
        notes,
      }),
      onmessage(ev: EventSourceMessage) {
        buffer += ev.data;
        setOutput(buffer);
      },
      onclose() {
        setLoading(false);
      },
      onerror(err: unknown) {
        console.error("SSE error:", err);
        controller.abort();
        setLoading(false);
      },
    });
  }

  /* ---------------------- AUDIO TRANSCRIPTION ---------------------- */

  async function handleTranscribe() {
    if (!audioFile) {
      setAudioError("Please upload a valid audio file.");
      return;
    }

    setTranscribing(true);
    setAudioError(null);

    const jwt = await getToken();
    if (!jwt) {
      setAudioError("Authentication required.");
      setTranscribing(false);
      return;
    }

    try {
      const formData = new FormData();
      formData.append("file", audioFile);

      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${jwt}`,
        },
        body: formData,
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || "Upload failed.");
      }

      const data: { transcript: string } = await res.json();
      setTranscript(data.transcript);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setAudioError(err.message);
      } else {
        setAudioError("Unknown transcription error.");
      }
    } finally {
      setTranscribing(false);
    }
  }

  /* ---------------------- HELPERS ---------------------- */

  function useTranscriptAsNotes() {
    if (transcript) setNotes(transcript);
  }

  function downloadTranscript() {
    if (!transcript) return;
    const blob = new Blob([transcript], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "transcript.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function copyTranscript() {
    if (!transcript) return;
    await navigator.clipboard.writeText(transcript);
    alert("Transcript copied.");
  }

  /* ---------------------- RENDER ---------------------- */

  return (
    <div className="container mx-auto px-4 py-12 max-w-6xl">
      <h1 className="text-4xl font-bold text-gray-900 dark:text-gray-100 mb-6">
        Consultation Notes
      </h1>

      <div className="grid lg:grid-cols-2 gap-10">
        {/* ---------- LEFT SIDE: MANUAL NOTES + AI SUMMARY ---------- */}
        <div>
          <form
            onSubmit={handleSubmit}
            className="space-y-6 bg-white dark:bg-gray-800 rounded-xl shadow-lg p-8"
          >
            <div className="space-y-2">
              <label className="block text-sm text-gray-700 dark:text-gray-300">
                Patient Name
              </label>
              <input
                type="text"
                required
                value={patientName}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setPatientName(e.target.value)
                }
                className="w-full px-4 py-2 border rounded-lg dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm text-gray-700 dark:text-gray-300">
                Date of Visit
              </label>
              <DatePicker
                selected={visitDate}
                onChange={(d: Date | null) => setVisitDate(d)}
                dateFormat="yyyy-MM-dd"
                className="w-full px-4 py-2 border rounded-lg dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm text-gray-700 dark:text-gray-300">
                Consultation Notes
              </label>
              <textarea
                required
                rows={10}
                value={notes}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                  setNotes(e.target.value)
                }
                className="w-full px-4 py-2 border rounded-lg dark:bg-gray-700 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg disabled:bg-blue-400"
            >
              {loading ? "Generating Summary..." : "Generate Summary"}
            </button>
          </form>

          {output && (
            <section className="mt-8 bg-gray-50 dark:bg-gray-800 rounded-xl shadow-lg p-8">
              <div className="markdown-content prose dark:prose-invert">
                <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]}>
                  {output}
                </ReactMarkdown>
              </div>
            </section>
          )}
        </div>

        {/* ---------- RIGHT SIDE: AUDIO UPLOAD + TRANSCRIPTION ---------- */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-8">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
            Audio to Text (Dictation)
          </h2>

          <input
            type="file"
            accept="audio/*"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              const file = e.target.files?.[0] ?? null;
              setAudioFile(file);
              setTranscript("");
              setAudioError(null);
            }}
            className="w-full mb-4 text-sm"
          />

          {audioError && (
            <p className="text-sm text-red-500 mb-4">{audioError}</p>
          )}

          <button
            onClick={handleTranscribe}
            disabled={!audioFile || transcribing}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-lg mb-4 disabled:bg-emerald-400"
          >
            {transcribing ? "Transcribing..." : "Transcribe Audio"}
          </button>

          {transcript && (
            <>
              <div className="flex gap-2 mb-3">
                <button
                  onClick={useTranscriptAsNotes}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg text-sm"
                >
                  Use as Notes
                </button>

                <button
                  onClick={copyTranscript}
                  className="flex-1 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-900 dark:text-gray-100 py-2 rounded-lg text-sm"
                >
                  Copy
                </button>

                <button
                  onClick={downloadTranscript}
                  className="flex-1 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-900 dark:text-gray-100 py-2 rounded-lg text-sm"
                >
                  Download
                </button>
              </div>

              <div className="border rounded-lg p-4 bg-gray-50 dark:bg-gray-900 text-sm whitespace-pre-wrap">
                {transcript}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
