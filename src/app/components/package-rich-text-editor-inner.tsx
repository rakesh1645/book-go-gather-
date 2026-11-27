import { useMemo } from "react";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";

type Props = {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
  instanceKey?: string;
};

export default function PackageRichTextEditorInner({
  value,
  onChange,
  disabled,
  instanceKey,
}: Props) {
  const modules = useMemo(
    () => ({
      toolbar: {
        container: [
          ["bold", "italic", "underline"],
          [{ list: "ordered" }, { list: "bullet" }],
          [{ align: [] }],
          ["link"],
          ["clean"],
        ],
      },
    }),
    [],
  );

  const formats = [
    "bold",
    "italic",
    "underline",
    "list",
    "bullet",
    "align",
    "link",
  ];

  return (
    <div className="package-rich-text-editor rounded-lg border border-border/60 bg-card overflow-hidden [&_.ql-toolbar]:border-border/60 [&_.ql-toolbar]:bg-secondary/30 [&_.ql-container]:border-border/60 [&_.ql-editor]:min-h-[120px] [&_.ql-editor]:max-h-[220px] [&_.ql-editor]:overflow-y-auto [&_.ql-editor]:text-[0.8125rem] [&_.ql-editor]:text-foreground">
      <ReactQuill
        key={instanceKey ?? "package-desc"}
        theme="snow"
        value={value}
        onChange={onChange}
        modules={modules}
        formats={formats}
        readOnly={disabled}
        placeholder="Describe this package…"
      />
    </div>
  );
}
