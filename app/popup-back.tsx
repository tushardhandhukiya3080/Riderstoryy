"use client";
import { createContext, useContext, useEffect, type RefObject } from "react";
import { ArrowLeft } from "lucide-react";
import { T } from "./language";

type Action = (() => void) | null;
export const StepBack = createContext<RefObject<Action> | null>(null);

export function useStepBack(action: Action) {
  const handler = useContext(StepBack);
  useEffect(() => {
    if (!handler) return;
    handler.current = action;
    return () => {
      handler.current = null;
    };
  }, [handler, action]);
}

export function PopupBack({ back }: { back: () => void }) {
  return (
    <button type="button" className="popup-back" onClick={back}>
      <ArrowLeft aria-hidden="true" />
      <T value="Back" />
    </button>
  );
}
