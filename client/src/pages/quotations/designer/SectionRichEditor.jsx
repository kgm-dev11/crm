import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyle } from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import FontFamily from '@tiptap/extension-font-family';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Redo2,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const FONT_OPTIONS = [
  { label: 'Default', value: '' },
  { label: 'Sans (Segoe/System)', value: '"Segoe UI", system-ui, sans-serif' },
  { label: 'Serif (Georgia)', value: 'Georgia, "Times New Roman", serif' },
  { label: 'Trebuchet', value: '"Trebuchet MS", sans-serif' },
];

export function SectionRichEditor({ html, onChange, editable = true }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Underline,
      TextStyle,
      Color,
      FontFamily,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Link.configure({ openOnClick: false }),
      Image.configure({ inline: false }),
    ],
    content: html || '',
    editable,
    onUpdate: ({ editor: ed }) => {
      onChange?.(ed.getHTML());
    },
    editorProps: {
      attributes: {
        class:
          'min-h-[84px] px-3 py-2 text-xs leading-relaxed text-slate-800 focus:outline-none [&_h2]:text-sm [&_h2]:font-bold [&_h2]:my-1.5 [&_h3]:text-xs [&_h3]:font-semibold [&_h3]:my-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_img]:max-w-full [&_img]:rounded-md [&_img]:my-2',
      },
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (html !== editor.getHTML()) {
      editor.commands.setContent(html || '', { emitUpdate: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html]);

  if (!editor) return null;

  function toolBtn(active, onClick, icon, title) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title}
        className={cn(
          'rounded p-1 transition-colors',
          active
            ? 'bg-primary text-white'
            : 'text-slate-600 hover:bg-slate-200/80 hover:text-foreground'
        )}
      >
        {icon}
      </button>
    );
  }

  function handleSetLink() {
    const prev = editor.getAttributes('link').href || '';
    const url = window.prompt('Enter URL (https://…)', prev);
    if (url === null) return;
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    }
  }

  return (
    <div className="overflow-hidden rounded-md border border-border bg-white">
      {editable && (
        <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-slate-50 px-1.5 py-1">
          <select
            aria-label="Font family"
            className="mr-1 h-6 rounded border border-border bg-white px-1 text-[11px] text-slate-700"
            value={editor.getAttributes('textStyle').fontFamily || ''}
            onChange={(e) => {
              const v = e.target.value;
              if (!v) editor.chain().focus().unsetFontFamily().run();
              else editor.chain().focus().setFontFamily(v).run();
            }}
          >
            {FONT_OPTIONS.map((f) => (
              <option key={f.label} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>

          {toolBtn(editor.isActive('heading', { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run(), <span className="px-1 text-[10px] font-bold">H2</span>, 'Heading 2')}
          {toolBtn(editor.isActive('heading', { level: 3 }), () => editor.chain().focus().toggleHeading({ level: 3 }).run(), <span className="px-1 text-[10px] font-bold">H3</span>, 'Heading 3')}
          {toolBtn(editor.isActive('bold'), () => editor.chain().focus().toggleBold().run(), <Bold className="h-3.5 w-3.5" />, 'Bold')}
          {toolBtn(editor.isActive('italic'), () => editor.chain().focus().toggleItalic().run(), <Italic className="h-3.5 w-3.5" />, 'Italic')}
          {toolBtn(editor.isActive('underline'), () => editor.chain().focus().toggleUnderline().run(), <UnderlineIcon className="h-3.5 w-3.5" />, 'Underline')}
          {toolBtn(editor.isActive('highlight'), () => editor.chain().focus().toggleHighlight({ color: '#FEF08A' }).run(), <Highlighter className="h-3.5 w-3.5" />, 'Highlight')}

          <input
            type="color"
            title="Text colour"
            className="mx-0.5 h-5 w-5 cursor-pointer rounded border border-border p-0"
            onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
          />

          <span className="mx-1 h-4 w-px bg-border" />

          {toolBtn(editor.isActive({ textAlign: 'left' }), () => editor.chain().focus().setTextAlign('left').run(), <AlignLeft className="h-3.5 w-3.5" />, 'Align Left')}
          {toolBtn(editor.isActive({ textAlign: 'center' }), () => editor.chain().focus().setTextAlign('center').run(), <AlignCenter className="h-3.5 w-3.5" />, 'Align Center')}
          {toolBtn(editor.isActive({ textAlign: 'right' }), () => editor.chain().focus().setTextAlign('right').run(), <AlignRight className="h-3.5 w-3.5" />, 'Align Right')}
          {toolBtn(editor.isActive({ textAlign: 'justify' }), () => editor.chain().focus().setTextAlign('justify').run(), <AlignJustify className="h-3.5 w-3.5" />, 'Justify')}

          <span className="mx-1 h-4 w-px bg-border" />

          {toolBtn(editor.isActive('bulletList'), () => editor.chain().focus().toggleBulletList().run(), <List className="h-3.5 w-3.5" />, 'Bullet List')}
          {toolBtn(editor.isActive('orderedList'), () => editor.chain().focus().toggleOrderedList().run(), <ListOrdered className="h-3.5 w-3.5" />, 'Numbered List')}
          {toolBtn(editor.isActive('link'), handleSetLink, <Link2 className="h-3.5 w-3.5" />, 'Insert Link')}

          <span className="mx-1 h-4 w-px bg-border" />

          {toolBtn(false, () => editor.chain().focus().undo().run(), <Undo2 className="h-3.5 w-3.5" />, 'Undo')}
          {toolBtn(false, () => editor.chain().focus().redo().run(), <Redo2 className="h-3.5 w-3.5" />, 'Redo')}
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
