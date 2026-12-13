"use client";
import { isChineseLocale } from "../internal/locale";
import { useEditor, EditorContent, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect } from "react";
import { Button } from "../components/button";
import { useVoidmix } from "../ui/voidmix-provider";
export type RichDocument = JSONContent;
export function RichTextEditor({
  label,
  value,
  defaultValue,
  onChange,
  readOnly = false,
}: {
  label: string;
  value?: RichDocument;
  defaultValue?: RichDocument;
  onChange?: (doc: RichDocument) => void;
  readOnly?: boolean;
}) {
  const zh = isChineseLocale(useVoidmix().locale);
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: false })],
    content: value ?? defaultValue,
    immediatelyRender: false,
    editable: !readOnly,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
        class:
          "min-h-40 px-3 py-2 text-sm leading-relaxed focus:outline-none [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:ps-5 [&_ol]:ps-5 [&_h2]:text-lg [&_h2]:font-semibold [&_pre]:bg-muted [&_pre]:p-2",
      },
    },
    onUpdate: ({ editor }) => onChange?.(editor.getJSON()),
  });
  useEffect(() => {
    editor?.setEditable(!readOnly, false);
  }, [editor, readOnly]);
  useEffect(() => {
    if (editor && value && JSON.stringify(editor.getJSON()) !== JSON.stringify(value))
      editor.commands.setContent(value, { emitUpdate: false });
  }, [editor, value]);
  return (
    <div className="rounded-control border border-input focus-within:border-ring">
      {editor && !readOnly && (
        <div
          role="group"
          aria-label={zh ? "文本格式" : "Formatting"}
          className="flex flex-wrap gap-1 border-b border-border p-1"
        >
          {(
            [
              ["bold", zh ? "粗体" : "Bold", () => editor.chain().focus().toggleBold().run()],
              ["italic", zh ? "斜体" : "Italic", () => editor.chain().focus().toggleItalic().run()],
              [
                "heading",
                zh ? "标题" : "Heading",
                () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
              ],
              [
                "bulletList",
                zh ? "列表" : "List",
                () => editor.chain().focus().toggleBulletList().run(),
              ],
              [
                "codeBlock",
                zh ? "代码" : "Code",
                () => editor.chain().focus().toggleCodeBlock().run(),
              ],
            ] as const
          ).map(([key, title, run]) => (
            <Button
              size="sm"
              variant={editor.isActive(key) ? "secondary" : "ghost"}
              key={key}
              aria-pressed={editor.isActive(key)}
              onClick={run}
            >
              {title}
            </Button>
          ))}
          <Button
            size="sm"
            variant="ghost"
            disabled={!editor.can().undo()}
            onClick={() => editor.chain().focus().undo().run()}
          >
            {zh ? "撤销" : "Undo"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!editor.can().redo()}
            onClick={() => editor.chain().focus().redo().run()}
          >
            {zh ? "重做" : "Redo"}
          </Button>
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
