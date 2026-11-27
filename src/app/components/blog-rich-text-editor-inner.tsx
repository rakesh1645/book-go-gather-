import { useMemo } from "react";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";

type Props = {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
  instanceKey?: string;
};

export default function BlogRichTextEditorInner({
  value,
  onChange,
  disabled,
  instanceKey,
}: Props) {
  const modules = useMemo(
    () => ({
      toolbar: {
        container: [
          [{ header: [1, 2, 3, false] }],
          ["bold", "italic", "underline", "strike"],
          [{ color: [] }, { background: [] }],
          [{ script: "sub" }, { script: "super" }],
          [{ list: "ordered" }, { list: "bullet" }],
          [{ indent: "-1" }, { indent: "+1" }],
          [{ align: [] }],
          ["blockquote", "code-block"],
          ["link", "image", "video"],
          ["clean"],
        ],
      },
    }),
    [],
  );

  const formats = [
    "header",
    "bold",
    "italic",
    "underline",
    "strike",
    "color",
    "background",
    "script",
    "list",
    "bullet",
    "indent",
    "align",
    "blockquote",
    "code-block",
    "link",
    "image",
    "video",
  ];

  return (
    <div className="blog-rich-text-editor rounded-lg border border-border/60 bg-card overflow-hidden [&_.ql-toolbar]:border-border/60 [&_.ql-toolbar]:bg-secondary/30 [&_.ql-container]:border-border/60 [&_.ql-editor]:min-h-[300px] [&_.ql-editor]:text-[0.875rem] [&_.ql-editor]:text-foreground">
      <ReactQuill
        key={instanceKey ?? "default"}
        theme="snow"
        value={value}
        onChange={onChange}
        modules={modules}
        formats={formats}
        readOnly={disabled}
        placeholder="Write your blog content here..."
      />
    </div>
  );
}
