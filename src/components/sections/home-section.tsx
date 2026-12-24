"use client";

import { MapPin } from "lucide-react";
import DecodingName from "@/components/decoding-name";
import { brief } from "@/lib/content";

/**
 * Home is the name, the brief, the assistant and the figure.
 *
 * The brief is just where he is: a location pin and the city. The CV is in
 * the nav. The chat dock and the figure are fixed layers owned by the
 * page.
 */
export default function HomeSection({ start = true }: { start?: boolean }) {
  return (
    <div className="home">
      <DecodingName start={start} />

      <div className="brief" data-on={start}>
        <p className="brief-line">
          <MapPin size={15} aria-hidden className="brief-pin" />
          <span>{brief.location}</span>
        </p>
      </div>
    </div>
  );
}
