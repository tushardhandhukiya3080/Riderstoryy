"use client";
import { useEffect, useRef, useState } from "react";
import { PopupBack } from "./popup-back";
import { Camera, Upload, X } from "lucide-react";

// Phone cameras often produce files larger than the upload limit.
async function preparePhoto(file: File) {
  if (file.size > 32 * 1024 * 1024) throw Error("Choose a photo under 32 MB.");
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    await image.decode().catch(() => {
      throw Error("This photo could not be read. Try a JPG or PNG.");
    });
    const w = image.naturalWidth,
      h = image.naturalHeight;
    if (Math.min(w, h) < 200)
      throw Error("This photo is too small. Take a closer photo.");
    const scale = Math.min(1, 2000 / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const context = canvas.getContext("2d");
    if (!context)
      throw Error("Unable to prepare the photo. Try a smaller image.");
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.93, 0.84, 0.72]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality),
      );
      if (blob && blob.size <= 2 * 1024 * 1024)
        return new File([blob], "document.jpg", { type: "image/jpeg" });
    }
    throw Error("Try a smaller photo with the document filling the frame.");
  } finally {
    URL.revokeObjectURL(source);
  }
}

function LiveCamera({
  label,
  hint,
  close,
  capture,
}: {
  label: string;
  hint: string;
  close: () => void;
  capture: (file: File) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, report] = useState("");
  useEffect(() => {
    const modal = dialog.current!,
      player = video.current!;
    modal.showModal();
    let disposed = false;
    let stream: MediaStream | undefined;
    function stop() {
      stream?.getTracks().forEach((track) => track.stop());
      player.srcObject = null;
    }
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        report(
          "Camera access requires HTTPS or localhost and a supported browser. You can also use Upload.",
        );
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        });
        if (disposed) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.getVideoTracks()[0].onended = () =>
          report("Camera disconnected. Go back and try again or use Upload.");
        player.srcObject = stream;
        await player.play();
      } catch (e) {
        if (disposed) return;
        stop();
        report(
          e instanceof DOMException && e.name === "NotAllowedError"
            ? "Allow camera access in your browser settings, then go back and try again."
            : "Camera unavailable. Check your webcam, close other camera apps or use Upload.",
        );
      }
    }
    void start();
    window.addEventListener("pagehide", stop);
    return () => {
      disposed = true;
      window.removeEventListener("pagehide", stop);
      stop();
      modal.close();
    };
  }, []);
  function snap() {
    const v = video.current!;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx || !canvas.width || !canvas.height)
      return report("No camera image. Go back and try again.");
    setReady(false);
    ctx.drawImage(v, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!dialog.current?.open) return;
        if (!blob) return report("Capture failed. Go back and try again.");
        capture(new File([blob], "capture.jpg", { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.97,
    );
  }
  return (
    <dialog
      ref={dialog}
      className="document-camera"
      aria-label={"Camera for " + label}
      onCancel={close}
    >
      <button
        type="button"
        className="close"
        aria-label="Close camera"
        onClick={close}
      >
        <X />
      </button>
      <PopupBack back={close} />
      <h3>{label}</h3>
      <p>{hint}</p>
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <>
          <video
            ref={video}
            muted
            autoPlay
            playsInline
            onPlaying={() => setReady(true)}
          />
          {!ready && <p role="status">Waiting for camera access?</p>}
          <button
            type="button"
            className="btn"
            disabled={!ready}
            onClick={snap}
          >
            <Camera /> Capture photo
          </button>
        </>
      )}
    </dialog>
  );
}

export function DocumentPhoto({
  name,
  label,
  hint,
  file,
  onChange,
  disabled,
}: {
  name: string;
  label: string;
  hint: string;
  file?: File;
  onChange: (f?: File) => void;
  disabled: boolean;
}) {
  const [camera, showCamera] = useState(false),
    gallery = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(""),
    [error, note] = useState(""),
    [processing, setProcessing] = useState(false);
  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  async function select(photo: File) {
    showCamera(false);
    note("");
    setProcessing(true);
    onChange();
    try {
      onChange(await preparePhoto(photo));
    } catch (e) {
      note(e instanceof Error ? e.message : "Try another photo.");
    } finally {
      setProcessing(false);
    }
  }
  return (
    <fieldset className="document-photo" disabled={disabled || processing}>
      <legend>{label}</legend>
      <small>{hint}</small>
      {camera && (
        <LiveCamera
          label={label}
          hint={hint}
          close={() => showCamera(false)}
          capture={select}
        />
      )}
      <input
        hidden
        ref={gallery}
        name={name}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label={"Upload " + label}
        onChange={(e) => {
          const photo = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (photo) void select(photo);
        }}
      />
      {preview && (
        <div className="document-preview">
          <img src={preview} alt={label + " preview"} />
          <button
            type="button"
            onClick={() => onChange()}
            aria-label={"Remove " + label}
          >
            <X size={18} />
          </button>
        </div>
      )}
      <div className="photo-options">
        <button
          type="button"
          onClick={() => {
            note("");
            showCamera(true);
          }}
        >
          <Camera size={17} />
          {file ? "Retake" : "Take photo"}
        </button>
        <button type="button" onClick={() => gallery.current?.click()}>
          <Upload size={16} />
          {file ? "Replace" : "Upload"}
        </button>
      </div>
      {processing && <small role="status">Preparing photo…</small>}
      {error && <small role="alert">{error}</small>}
    </fieldset>
  );
}
