"use client";
import { useEffect, useRef, useState } from "react";
import { PopupBack } from "./popup-back";
import { Send, X, Monitor, Smartphone, ArrowUpRight } from "lucide-react";

function destinations(link: string) {
  const url = new URL(link);
  const number = url.pathname.slice(1),
    text = url.searchParams.get("text") || "";
  return { number, text };
}

export function openChat(link: string, back?: () => void) {
  const d = destinations(link);
  window.dispatchEvent(
    new CustomEvent("rider-chat", { detail: { ...d, back } }),
  );
}

export function ChatDraft() {
  const ref = useRef<HTMLDialogElement>(null);
  const web = useRef<HTMLAnchorElement>(null);
  const [draft, set] = useState<
    (ReturnType<typeof destinations> & { back?: () => void }) | null
  >(null);
  const [choosing, choose] = useState(false);
  useEffect(() => {
    if (choosing) web.current?.focus();
  }, [choosing]);
  useEffect(() => {
    function prepare(e: Event) {
      choose(false);
      set((e as CustomEvent).detail);
    }
    function click(e: MouseEvent) {
      const a = (e.target as Element).closest<HTMLAnchorElement>(
        "a[href^='https://wa.me/']",
      );
      if (
        !a ||
        a.closest(".chat-draft") ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.altKey
      )
        return;
      e.preventDefault();
      openChat(a.href);
    }
    window.addEventListener("rider-chat", prepare);
    document.addEventListener("click", click);
    return () => {
      window.removeEventListener("rider-chat", prepare);
      document.removeEventListener("click", click);
    };
  }, []);
  useEffect(() => {
    if (draft && !ref.current?.open) ref.current?.showModal();
  }, [draft]);
  const canContinue = !!draft?.text.trim();
  const encoded = encodeURIComponent(draft?.text ?? "");
  return (
    <dialog
      ref={ref}
      className="chat-draft"
      aria-labelledby="draft-title"
      onClose={() => set(null)}
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close();
      }}
    >
      {draft && (
        <div>
          <button
            type="button"
            className="close"
            aria-label="Close message preview"
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
          <PopupBack
            back={() => {
              if (choosing) return choose(false);
              ref.current?.close();
              draft.back?.();
            }}
          />
          <h3 id="draft-title">Your WhatsApp message</h3>
          <p>
            Edit your enquiry for +{draft.number}, then choose WhatsApp Web or
            the app. You can review it again before sending.
          </p>
          <textarea
            aria-label="Enquiry message"
            placeholder="Write your message..."
            onChange={(e) => {
              choose(false);
              set({ ...draft, text: e.currentTarget.value });
            }}
            value={draft.text}
          />
          {!choosing ? (
            <button
              type="button"
              className="btn"
              disabled={!canContinue}
              onClick={() => choose(true)}
            >
              <Send /> Send to WhatsApp
            </button>
          ) : (
            <div
              className="chat-options"
              role="group"
              aria-label="Choose where to open WhatsApp"
            >
              <a
                ref={web}
                href={
                  "https://web.whatsapp.com/send?phone=" +
                  draft.number +
                  "&text=" +
                  encoded
                }
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => ref.current?.close()}
              >
                <Monitor /> WhatsApp Web <ArrowUpRight />
              </a>
              <a
                href={
                  "whatsapp://send?phone=" + draft.number + "&text=" + encoded
                }
                onClick={() => ref.current?.close()}
              >
                <Smartphone /> WhatsApp App <ArrowUpRight />
              </a>
            </div>
          )}
          {!canContinue && (
            <div role="status">Enter a message to continue.</div>
          )}
        </div>
      )}
    </dialog>
  );
}
