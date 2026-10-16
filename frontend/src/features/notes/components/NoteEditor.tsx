import { useEditor, EditorContent } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extension-placeholder';
import { Underline as UnderlineExt } from '@tiptap/extension-underline';
import { Highlight } from '@tiptap/extension-highlight';
import { TextStyle } from '@tiptap/extension-text-style';
import { Color } from '@tiptap/extension-color';
import DOMPurify from 'dompurify';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n/appI18n';
import {
  Bold as BoldIco,
  Italic as ItalicIco,
  Underline as UnderlineIco,
  Heading,
  ListIco,
  Highlighter,
} from '@/shared/ui/icons';

// Editor de notas con TipTap (rich text) — adaptado del NotaEditorTipTap de
// Recallia. El contenido se guarda como HTML sanitizado.

function isHtml(s: string): boolean {
  return /^\s*</.test(s);
}
function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function toContent(body: string): string {
  if (!body) return '';
  if (isHtml(body)) return body;
  // Texto plano / markdown-lite heredado -> párrafos.
  return body
    .split('\n')
    .map((l) => `<p>${escapeHtml(l) || '<br>'}</p>`)
    .join('');
}

const TEXT_COLORS = ['#ef4444', '#22c55e', '#3b82f6', '#eab308', '#7c3aed'];

export default function NoteEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (html: string) => void;
}) {
  const { t } = useTranslation();
  const editor = useEditor({
    extensions: [
      StarterKit,
      UnderlineExt,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      Placeholder.configure({ placeholder: i18n.t('general.escribir') }),
    ],
    content: toContent(value),
    editorProps: { attributes: { class: 'nrme-tt' } },
    onUpdate: ({ editor }) => onChange(DOMPurify.sanitize(editor.getHTML())),
  });

  if (!editor) return <div className="nrme-tt-wrap" />;

  const btn = (active: boolean) => `nrme-tool ${active ? 'is-on' : ''}`;

  return (
    <div className="nrme-tt-wrap">
      <div className="nrme-tools">
        <button
          type="button"
          className={btn(editor.isActive('heading', { level: 1 }))}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          title={t('tabs.nota.formato.titulo')}
        >
          <Heading />
        </button>
        <button
          type="button"
          className={btn(editor.isActive('bold'))}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title={t('tabs.nota.formato.negrita')}
        >
          <BoldIco />
        </button>
        <button
          type="button"
          className={btn(editor.isActive('italic'))}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title={t('tabs.nota.formato.cursiva')}
        >
          <ItalicIco />
        </button>
        <button
          type="button"
          className={btn(editor.isActive('underline'))}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          title={t('tabs.nota.formato.subrayado')}
        >
          <UnderlineIco />
        </button>
        <button
          type="button"
          className={btn(editor.isActive('bulletList'))}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          title={t('tabs.nota.formato.lista')}
        >
          <ListIco />
        </button>
        <button
          type="button"
          className={btn(editor.isActive('highlight'))}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleHighlight().run()}
          title={t('tabs.nota.formato.resaltado')}
        >
          <Highlighter />
        </button>
        <span className="nrme-tool-sep" />
        {TEXT_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            className="nrme-color"
            style={{ background: c }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().setColor(c).run()}
            title={t('tabs.nota.formato.color', { color: c })}
            aria-label={t('tabs.nota.formato.color', { color: c })}
          />
        ))}
        <button
          type="button"
          className="nrme-color nrme-color--reset"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().unsetColor().run()}
          title={t('tabs.nota.formato.quitarColor')}
          aria-label={t('tabs.nota.formato.quitarColor')}
        >
          A
        </button>
      </div>
      <div className="nrme-tt-content">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
