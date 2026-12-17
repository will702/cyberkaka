import React from "react";
import { category } from "../../../packages/agent/knowledge.ts";
import type { Draft } from "../../../packages/agent/index.ts";

export function ClassificationChips({ d }: { d: Draft }) {
  if (!d.category && !d.cwe && !d.confidence) return null;
  return (
    <div className="filter-chips" style={{ marginTop: 8 }}>
      {d.category && (
        <span className="chip">
          {d.category} · {category(d.category)}
        </span>
      )}
      {d.cwe && <span className="chip mono">{d.cwe}</span>}
      {d.confidence && (
        <span className="chip">Keyakinan {d.confidence}</span>
      )}
    </div>
  );
}
