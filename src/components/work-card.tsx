"use client";

import {
  Activity,
  ArrowUpRight,
  Bot,
  Coins,
  Database,
  Network,
  Plug,
  ScanEye,
  ScanText,
  Search,
  Shapes,
  ShieldAlert,
  Sparkles,
  Sprout,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import RichText from "@/components/rich-text";

/**
 * One line of Experience or Projects: an icon, one plain-English sentence,
 * and an arrow. The whole line is the button that opens the item's detail
 * page — the case study — so the summary is readable on its own and the depth
 * is one click in.
 *
 * Exactly one bullet in a list is `active` (it follows the scroll, and hover
 * or focus moves it), which is what keeps a long list reading as a position
 * in a timeline rather than a wall of equal lines.
 */

/* The icons the cards carried, kept per item. Keyed by the schematic id each
   item already has, so content.ts needs nothing new. */
const ART: Record<string, LucideIcon> = {
  workflow: Workflow,
  gateway: Network,
  cost: Coins,
  observability: Activity,
  mcp: Plug,
  agents: Bot,
  documents: ScanText,
  retrieval: Search,
  nl2query: Database,
  vision: ScanEye,
  attack: ShieldAlert,
  groot: Sprout,
  vae: Shapes,
};

export type BulletProps = {
  text: string;
  art?: string;
  active: boolean;
  onActivate: () => void;
  /** Opens the item's detail page. Without it the line is plain text — no
      button, no arrow (Experience, for now). */
  onOpen?: () => void;
  /** Read after the sentence by screen readers, e.g. "details: LLM Cost Governance". */
  detail?: string;
};

export default function WorkBullet({ text, art, active, onActivate, onOpen, detail }: BulletProps) {
  const Icon = (art && ART[art]) || Sparkles;

  if (!onOpen) {
    return (
      <div className="wbullet wbullet--static" data-active={active || undefined} onMouseEnter={onActivate}>
        <span className="wbullet-icon" aria-hidden>
          <Icon size={18} strokeWidth={1.6} />
        </span>
        <span className="wbullet-text">
          <RichText text={text} />
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      className="wbullet"
      data-active={active || undefined}
      onClick={onOpen}
      onMouseEnter={onActivate}
      onFocus={onActivate}
      aria-haspopup="dialog"
    >
      <span className="wbullet-icon" aria-hidden>
        <Icon size={18} strokeWidth={1.6} />
      </span>
      <span className="wbullet-text">
        <RichText text={text} />
        {detail && <span className="sr-only"> — details: {detail}</span>}
      </span>
      <ArrowUpRight size={15} className="wbullet-go" aria-hidden />
    </button>
  );
}
