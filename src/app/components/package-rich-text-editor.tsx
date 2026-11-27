import { lazy, Suspense, useEffect, useState } from "react";

const EditorInner = lazy(() => import("./package-rich-text-editor-inner"));

type Props = {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
  instanceKey?: string;
};

export function PackageRichTextEditor(props: Props) {
  const [client, setClient] = useState(false);

  useEffect(() => {
    setClient(true);
  }, []);

  if (!client) {
    return (
      <div className="rounded-lg border border-border/60 bg-card min-h-[120px] flex items-center justify-center text-muted-foreground text-[0.8125rem]">
        Loading editor…
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="rounded-lg border border-border/60 bg-card min-h-[120px] flex items-center justify-center text-muted-foreground text-[0.8125rem]">
          Loading editor…
        </div>
      }
    >
      <EditorInner {...props} />
    </Suspense>
  );
}

export function hasRichTextContent(html: string): boolean {
  const text = String(html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > 0;
}

export function stripRichText(html: string): string {
  return String(html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}
