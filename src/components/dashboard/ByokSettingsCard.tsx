"use client";

import { AiProvider } from "@prisma/client";
import { useState, useTransition, type FormEvent } from "react";
import { removeUserApiKey, saveUserApiKey } from "@/app/actions/byok";
import {
  clearCustomDigestEmail,
  updateDeliverySettings,
} from "@/app/actions/delivery-settings";

interface ByokSettingsCardProps {
  currentProvider: AiProvider | null;
  keyLastFour: string | null;
  primaryEmail: string;
  digestEmail: string | null;
  digestEmailVerified: boolean;
  digestEnabled: boolean;
  preferredKeywords: string[];
  preferredLocations: string[];
}

const providers = [
  { value: AiProvider.OPENROUTER, label: "OpenRouter" },
  { value: AiProvider.GEMINI, label: "Google Gemini" },
  { value: AiProvider.OPENAI, label: "OpenAI" },
  { value: AiProvider.DEEPSEEK, label: "DeepSeek" },
];

export default function ByokSettingsCard({
  currentProvider,
  keyLastFour,
  primaryEmail,
  digestEmail: initialDigestEmail,
  digestEmailVerified: initialDigestEmailVerified,
  digestEnabled: initialDigestEnabled,
  preferredKeywords,
  preferredLocations,
}: ByokSettingsCardProps) {
  const [provider, setProvider] = useState(
    currentProvider ?? AiProvider.OPENROUTER,
  );
  const [apiKey, setApiKey] = useState("");
  const [activeKey, setActiveKey] = useState(
    currentProvider && keyLastFour
      ? { provider: currentProvider, keyLastFour }
      : null,
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isDeliveryPending, startDeliveryTransition] = useTransition();
  const [digestEmail, setDigestEmail] = useState(initialDigestEmail ?? "");
  const [savedDigestEmail, setSavedDigestEmail] = useState(
    initialDigestEmail ?? "",
  );
  const [digestEmailVerified, setDigestEmailVerified] = useState(
    initialDigestEmailVerified,
  );
  const [digestEnabled, setDigestEnabled] = useState(initialDigestEnabled);
  const [keywordsText, setKeywordsText] = useState(
    preferredKeywords.join(", "),
  );
  const [locationsText, setLocationsText] = useState(
    preferredLocations.join(", "),
  );
  const [deliveryFeedback, setDeliveryFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    if (!apiKey.trim()) {
      setFeedback({ type: "error", message: "Enter an API key." });
      return;
    }

    startTransition(async () => {
      const result = await saveUserApiKey(provider, apiKey);
      if (!result.success) {
        setFeedback({ type: "error", message: result.error });
        return;
      }

      setApiKey("");
      setProvider(result.provider);
      setActiveKey({
        provider: result.provider,
        keyLastFour: result.keyLastFour,
      });
      setFeedback({ type: "success", message: "API key validated and saved." });
    });
  }

  function handleRemove() {
    setFeedback(null);

    startTransition(async () => {
      const result = await removeUserApiKey();
      if (!result.success) {
        setFeedback({ type: "error", message: result.error });
        return;
      }

      setActiveKey(null);
      setApiKey("");
      setFeedback({ type: "success", message: "API key removed." });
    });
  }

  function handleDeliverySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDeliveryFeedback(null);

    startDeliveryTransition(async () => {
      const result = await updateDeliverySettings({
        digestEnabled,
        digestEmail,
        preferredKeywords: keywordsText.split(","),
        preferredLocations: locationsText.split(","),
      });

      if (!result.success) {
        setDeliveryFeedback({ type: "error", message: result.error });
        return;
      }

      const savedEmail = result.digestEmail ?? "";
      setDigestEmail(savedEmail);
      setSavedDigestEmail(savedEmail);
      setDigestEmailVerified(result.digestEmailVerified);
      setKeywordsText(
        keywordsText
          .split(",")
          .map((item) => item.trim().toLowerCase())
          .filter(Boolean)
          .filter((item, index, items) => items.indexOf(item) === index)
          .join(", "),
      );
      setLocationsText(
        locationsText
          .split(",")
          .map((item) => item.trim().toLowerCase())
          .filter(Boolean)
          .filter((item, index, items) => items.indexOf(item) === index)
          .join(", "),
      );
      setDeliveryFeedback({
        type: "success",
        message: "Delivery settings saved.",
      });
    });
  }

  function handleClearCustomEmail() {
    setDeliveryFeedback(null);

    startDeliveryTransition(async () => {
      const result = await clearCustomDigestEmail();
      if (!result.success) {
        setDeliveryFeedback({ type: "error", message: result.error });
        return;
      }

      setDigestEmail("");
      setSavedDigestEmail("");
      setDigestEmailVerified(false);
      setDeliveryFeedback({
        type: "success",
        message: "Digest delivery now uses your primary email.",
      });
    });
  }

  const customEmailIsVerified =
    Boolean(digestEmail) &&
    digestEmailVerified &&
    digestEmail.trim().toLowerCase() === savedDigestEmail;

  return (
    <section className="rounded-2xl border border-[#00574f]/80 bg-[#00332e]/70 p-6 text-[#A4F002] shadow-lg shadow-black/20 backdrop-blur-md">
      <div className="mb-5">
        <h2 className="text-lg font-bold">AI provider settings</h2>
        <p className="mt-1 text-sm text-[#A4F002]/70">
          Add your own provider key. It is encrypted before it is stored.
        </p>
        <p className="mt-1 text-xs text-[#A4F002]/55">
          Validation sends a minimal test request and may use a small amount of
          your provider quota.
        </p>
      </div>

      {activeKey && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#00574f] bg-[#002824] p-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#00574f] bg-[#00332e] px-3 py-1 text-xs font-sans text-[#A4F002]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#A4F002]" />
            Active: {activeKey.provider} ••••{activeKey.keyLastFour}
          </span>
          <button
            type="button"
            onClick={handleRemove}
            disabled={isPending}
            className="rounded-lg border border-red-400/40 px-3 py-1.5 text-xs font-semibold text-red-200 transition-colors hover:bg-red-400/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? "Please wait..." : "Remove Key"}
          </button>
        </div>
      )}

      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <label
            className="block text-xs font-semibold uppercase tracking-wide text-[#A4F002]/80"
            htmlFor="byok-provider"
          >
            Provider
          </label>
          <select
            id="byok-provider"
            value={provider}
            onChange={(event) => {
              const selectedProvider = providers.find(
                (option) => option.value === event.target.value,
              );
              if (selectedProvider) setProvider(selectedProvider.value);
            }}
            disabled={isPending}
            className="w-full rounded-lg border border-[#00574f] bg-[#002824] px-3 py-2.5 text-sm text-[#A4F002] outline-none focus:border-[#A4F002]/70 disabled:opacity-60"
          >
            {providers.map((option) => (
              <option
                className="bg-[#002824]"
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            className="block text-xs font-semibold uppercase tracking-wide text-[#A4F002]/80"
            htmlFor="byok-api-key"
          >
            API key
          </label>
          <input
            id="byok-api-key"
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            disabled={isPending}
            placeholder="Paste your provider API key"
            className="w-full rounded-lg border border-[#00574f] bg-[#002824] px-3 py-2.5 font-sans text-sm text-[#A4F002] outline-none placeholder:text-[#A4F002]/35 focus:border-[#A4F002]/70 disabled:opacity-60"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center justify-center rounded-lg bg-[#A4F002] px-4 py-2.5 text-sm font-bold text-[#00403A] transition-colors hover:bg-[#b7ff1f] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Validating..." : "Validate & Save Key"}
        </button>
      </form>

      {feedback && (
        <p
          aria-live="polite"
          className={`mt-4 text-sm ${
            feedback.type === "success" ? "text-[#A4F002]" : "text-red-300"
          }`}
        >
          {feedback.message}
        </p>
      )}

      <section className="mt-8 border-t border-[#00574f] pt-6">
        <div className="mb-5">
          <h3 className="text-base font-bold">Daily Digest Delivery</h3>
          <p className="mt-1 text-sm text-[#A4F002]/70">
            Choose where your daily job digest is sent and what roles you
            prefer.
          </p>
        </div>

        <div className="mb-5 space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#A4F002]/80">
            Primary email
          </p>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="min-w-0 break-all text-sm text-[#A4F002]/90">
              {primaryEmail}
            </span>
            <span className="shrink-0 rounded-full border border-[#A4F002]/40 bg-[#A4F002]/10 px-2 py-0.5 text-xs font-semibold text-[#A4F002]">
              Verified
            </span>
          </div>
        </div>

        <form className="space-y-5" onSubmit={handleDeliverySubmit}>
          <div className="space-y-1.5">
            <label
              className="block text-xs font-semibold uppercase tracking-wide text-[#A4F002]/80"
              htmlFor="digest-email"
            >
              Custom digest email (optional)
            </label>
            <input
              id="digest-email"
              type="email"
              autoComplete="email"
              maxLength={254}
              value={digestEmail}
              onChange={(event) => setDigestEmail(event.target.value)}
              disabled={isDeliveryPending}
              placeholder="Use your primary email"
              className="w-full min-w-0 rounded-lg border border-[#00574f] bg-[#002824] px-3 py-2.5 text-sm text-[#A4F002] outline-none placeholder:text-[#A4F002]/35 focus:border-[#A4F002]/70 disabled:opacity-60"
            />
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <span
                className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                  customEmailIsVerified
                    ? "border-[#A4F002]/40 bg-[#A4F002]/10 text-[#A4F002]"
                    : "border-amber-300/40 bg-amber-300/10 text-amber-200"
                }`}
              >
                {customEmailIsVerified
                  ? "Verified"
                  : digestEmail.trim()
                    ? "Pending Verification"
                    : "No custom email"}
              </span>
              <button
                type="button"
                onClick={handleClearCustomEmail}
                disabled={isDeliveryPending}
                className="text-xs font-semibold text-[#A4F002]/80 underline decoration-[#A4F002]/40 underline-offset-2 transition-colors hover:text-[#A4F002] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Reset to primary email
              </button>
            </div>
          </div>

          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-[#00574f] bg-[#002824] p-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold">Daily digests</p>
              <p className="text-xs text-[#A4F002]/65">
                {digestEnabled
                  ? "Your daily digest is active."
                  : "Your daily digest is paused."}
              </p>
            </div>
            <label className="inline-flex shrink-0 cursor-pointer items-center gap-2">
              <span className="sr-only">
                {digestEnabled ? "Pause daily digests" : "Resume daily digests"}
              </span>
              <span
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  digestEnabled ? "bg-[#A4F002]" : "bg-[#00574f]"
                }`}
              >
                <input
                  type="checkbox"
                  checked={digestEnabled}
                  onChange={(event) => setDigestEnabled(event.target.checked)}
                  disabled={isDeliveryPending}
                  aria-label={
                    digestEnabled ? "Pause daily digests" : "Resume daily digests"
                  }
                  className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                />
                <span
                  className={`pointer-events-none absolute left-1 h-4 w-4 rounded-full bg-[#A4F002] transition-transform ${
                    digestEnabled ? "translate-x-5 bg-[#00403A]" : ""
                  }`}
                />
              </span>
              <span className="text-xs font-semibold">
                {digestEnabled ? "On" : "Paused"}
              </span>
            </label>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <label
                className="block text-xs font-semibold uppercase tracking-wide text-[#A4F002]/80"
                htmlFor="preferred-keywords"
              >
                Role keywords
              </label>
              <input
                id="preferred-keywords"
                type="text"
                value={keywordsText}
                onChange={(event) => setKeywordsText(event.target.value)}
                disabled={isDeliveryPending}
                placeholder="frontend, react, backend"
                className="w-full min-w-0 rounded-lg border border-[#00574f] bg-[#002824] px-3 py-2.5 text-sm text-[#A4F002] outline-none placeholder:text-[#A4F002]/35 focus:border-[#A4F002]/70 disabled:opacity-60"
              />
              <p className="text-xs text-[#A4F002]/55">
                Separate entries with commas.
              </p>
            </div>
            <div className="min-w-0 space-y-1.5">
              <label
                className="block text-xs font-semibold uppercase tracking-wide text-[#A4F002]/80"
                htmlFor="preferred-locations"
              >
                Locations
              </label>
              <input
                id="preferred-locations"
                type="text"
                value={locationsText}
                onChange={(event) => setLocationsText(event.target.value)}
                disabled={isDeliveryPending}
                placeholder="dhaka, remote"
                className="w-full min-w-0 rounded-lg border border-[#00574f] bg-[#002824] px-3 py-2.5 text-sm text-[#A4F002] outline-none placeholder:text-[#A4F002]/35 focus:border-[#A4F002]/70 disabled:opacity-60"
              />
              <p className="text-xs text-[#A4F002]/55">
                Separate entries with commas.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={isDeliveryPending}
            className="inline-flex w-full items-center justify-center rounded-lg bg-[#A4F002] px-4 py-2.5 text-sm font-bold text-[#00403A] transition-colors hover:bg-[#b7ff1f] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {isDeliveryPending ? "Saving..." : "Save delivery settings"}
          </button>
        </form>

        {deliveryFeedback && (
          <p
            aria-live="polite"
            className={`mt-4 text-sm ${
              deliveryFeedback.type === "success"
                ? "text-[#A4F002]"
                : "text-red-300"
            }`}
          >
            {deliveryFeedback.message}
          </p>
        )}
      </section>
    </section>
  );
}
