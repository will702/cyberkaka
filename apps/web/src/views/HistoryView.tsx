import React from "react";
import {
  CheckCircle,
  ClockCounterClockwise,
  GitDiff,
  Key,
  Lightning,
  UploadSimple,
  XCircle,
} from "@phosphor-icons/react";
import type { View } from "../../../../packages/shared/state.ts";
import { displayHistoryEvent } from "../lib/localize.ts";

type HistoryViewProps = {
  history: View["history"];
};

function EventIcon({ text }: { text: string }) {
  if (text.startsWith("Approved") || text.startsWith("Confirmed")) {
    return <CheckCircle weight="fill" aria-hidden="true" />;
  }
  if (text.startsWith("Declined")) {
    return <XCircle weight="fill" aria-hidden="true" />;
  }
  if (text.startsWith("Completed")) {
    return <Lightning weight="fill" aria-hidden="true" />;
  }
  if (text.startsWith("Imported")) {
    return <UploadSimple weight="bold" aria-hidden="true" />;
  }
  if (text.startsWith("Compared")) {
    return <GitDiff weight="regular" aria-hidden="true" />;
  }
  if (text.startsWith("Rotated")) {
    return <Key weight="regular" aria-hidden="true" />;
  }
  return <ClockCounterClockwise weight="regular" aria-hidden="true" />;
}

export function HistoryView({ history }: HistoryViewProps) {
  return (
    <section className="xe-audit-ledger">
      {!history.length ? (
        <p className="xe-empty">No workspace events recorded yet.</p>
      ) : (
        history.map((h, i) => {
          const text = displayHistoryEvent(h.event);
          return (
            <div className="xe-audit-row" key={i}>
              <span className="xe-audit-time">{h.created} UTC</span>
              <span className="xe-audit-event">
                <EventIcon text={text} />
                <span>{text}</span>
              </span>
            </div>
          );
        })
      )}
    </section>
  );
}
