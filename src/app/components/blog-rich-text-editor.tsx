import { lazy, Suspense, useEffect, useState } from "react";

const EditorInner = lazy(() => import("./blog-rich-text-editor-inner"));

type Props = {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
  instanceKey?: string;
};

const shellClass =
  "blog-rich-text-editor rounded-lg border border-border/60 bg-card overflow-hidden min-h-[300px] flex items-center justify-center text-muted-foreground text-[0.875rem]";

export function BlogRichTextEditor(props: Props) {
  const [client, setClient] = useState(false);
  useEffect(() => {
    setClient(true);
  }, []);

  if (!client) {
    return <div className={shellClass}>Loading editor…</div>;
  }

  return (
    <Suspense fallback={<div className={shellClass}>Loading editor…</div>}>
      <EditorInner {...props} />
    </Suspense>
  );
}
