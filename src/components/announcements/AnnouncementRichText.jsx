import React from "react";
import LinkifiedText from "./LinkifiedText";

function InlineFormattedText({ text = "" }) {
  const parts = String(text).split(/(\\*\\*.*?\\*\\*|==.*?==)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index} className="font-extrabold"><LinkifiedText text={part.slice(2, -2)} /></strong>;
    }
    if (part.startsWith("==") && part.endsWith("==")) {
      return <mark key={index} className="rounded bg-yellow-200 px-1 font-semibold text-slate-900"><LinkifiedText text={part.slice(2, -2)} /></mark>;
    }
    return <LinkifiedText key={index} text={part} />;
  });
}

export default function AnnouncementRichText({ text = "", className = "", inline = false }) {
  if (inline) return <span className={className}><InlineFormattedText text={text} /></span>;

  return (
    <div className={className}>
      {String(text).split("\\n").map((line, index) => {
        const isHeading = line.startsWith("## ");
        const content = isHeading ? line.slice(3) : line;
        return (
          <p key={index} className={isHeading ? "my-2 text-base font-extrabold text-orange-700" : "min-h-[1em]"}>
            <InlineFormattedText text={content} />
          </p>
        );
      })}
    </div>
  );
}
