import type { ForkOption, PreviewBlock } from "@/lib/types";

function FieldBlock({ block }: { block: PreviewBlock }) {
  return (
    <div className="space-y-1">
      <p className="text-[10px] font-semibold text-ink/55">{block.label}</p>
      <div className="h-7 rounded-md border border-ink/15 bg-white px-2 py-1 text-[10px] text-ink/30">
        {block.type === "field" ? "Type here" : ""}
      </div>
    </div>
  );
}

function Block({ block }: { block: PreviewBlock }) {
  if (block.type === "field") return <FieldBlock block={block} />;
  if (block.type === "button") {
    return (
      <div className="rounded-md bg-cobalt px-2 py-1.5 text-center text-[10px] font-bold text-white shadow-sm">
        {block.label}
      </div>
    );
  }
  if (block.type === "slots") {
    return (
      <div className="space-y-1">
        <p className="text-[10px] font-semibold text-ink/55">{block.label}</p>
        <div className="flex flex-wrap gap-1">
          {(block.items ?? ["10:00", "11:00", "12:00"]).map((item, index) => (
            <span
              key={item}
              className={`rounded border px-1.5 py-1 text-[9px] font-semibold ${
                index === 1 ? "border-cobalt bg-cobalt text-white" : "border-ink/15 bg-white text-ink/60"
              }`}
            >
              {item}
            </span>
          ))}
        </div>
      </div>
    );
  }
  if (block.type === "gallery") {
    return (
      <div className="space-y-1">
        <p className="text-[10px] font-semibold text-ink/55">{block.label}</p>
        <div className="grid grid-cols-3 gap-1">
          {(block.items ?? ["One", "Two", "Three"]).slice(0, 3).map((item, index) => (
            <div
              key={item}
              className={`flex h-10 items-end rounded p-1 text-[7px] font-bold uppercase tracking-wide text-ink/60 ${
                index === 0 ? "bg-[#d9e1ff]" : index === 1 ? "bg-[#f3e3cd]" : "bg-[#d7e8df]"
              }`}
            >
              {item}
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (block.type === "price") {
    return (
      <div className="rounded-md bg-ink px-2 py-2 text-center">
        <p className="text-[10px] font-bold text-white">{block.label}</p>
      </div>
    );
  }
  return (
    <div className="flex items-start gap-1.5 rounded-md bg-mist/70 px-2 py-1.5">
      <span className="mt-1 size-1 shrink-0 rounded-full bg-ink/40" aria-hidden="true" />
      <p className="text-[9px] leading-snug text-ink/60">{block.label}</p>
    </div>
  );
}

export function ForkPreview({ option, label }: { option: ForkOption; label: "A" | "B" }) {
  return (
    <div className="preview-shell" aria-hidden="true">
      <div className="preview-bar">
        <span className="preview-dot" />
        <span className="preview-dot" />
        <span className="preview-dot" />
        <span className="ml-auto text-[8px] font-bold uppercase tracking-[0.14em] text-ink/35">
          Preview {label}
        </span>
      </div>
      <div className="space-y-1.5 p-2.5">
        {option.blocks.map((block, index) => (
          <Block key={`${block.type}-${block.label}-${index}`} block={block} />
        ))}
      </div>
    </div>
  );
}
