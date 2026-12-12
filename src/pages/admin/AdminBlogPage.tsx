// Admin screen for blog posts: the form on top, the list of posts below.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import JoditEditor from 'jodit-react';
import { Pencil, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { useToast } from '../../components/common/Toast';
import { useConfirm } from '../../components/common/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import { blogService } from '../../services/api';
import { BLOG_CATEGORIES, slugify, toHtml } from '../../lib/blog';
import { JournalArticle } from '../../types';

const EMPTY = {
  title: '',
  slug: '',
  category: BLOG_CATEGORIES[0] as JournalArticle['category'],
  excerpt: '',
  content: '',
  coverImage: '',
  metaTitle: '',
  metaDescription: '',
  keywords: ''
};

const MAX_IMAGE_MB = 5;
const input = 'w-full px-3 py-2.5 bg-white border border-forest/15 rounded-xl text-xs text-forest focus:outline-none focus:ring-2 focus:ring-forest/30';

const Field: React.FC<{ label: string; help?: string; children: React.ReactNode }> = ({ label, help, children }) => (
  <label className="block space-y-1.5">
    <span className="block text-xs font-bold text-forest">{label}</span>
    {children}
    {help && <span className="block text-[11px] text-forest/60">{help}</span>}
  </label>
);

export const AdminBlogPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [posts, setPosts] = useState<JournalArticle[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  // The editor keeps its own text while typing; we read it from this ref when saving.
  const content = useRef('');
  // Changing this number gives a fresh editor; without it, old text stays after saving or cancelling.
  const [editorKey, setEditorKey] = useState(0);

  const editorConfig = useMemo(() => ({ height: 420, placeholder: 'Start writing...', askBeforePasteHTML: false, toolbarAdaptive: false }), []);

  const message = (err: any) => err?.response?.data?.message || 'Something went wrong. Please try again.';
  const set = (changes: Partial<typeof EMPTY>) => setForm(f => ({ ...f, ...changes }));

  const load = () => blogService.getAll().then(setPosts).catch(err => toast.error(message(err)));
  useEffect(() => { if (isAdmin) load(); }, [isAdmin]);

  const reset = () => {
    content.current = '';
    setForm(EMPTY);
    setEditingId(null);
    setSlugTouched(false);
    setEditorKey(k => k + 1);
  };

  const edit = (post: JournalArticle) => {
    const html = toHtml(post.content);
    content.current = html;
    setForm({
      title: post.title,
      slug: post.slug,
      category: post.category,
      excerpt: post.excerpt,
      content: html,
      coverImage: post.coverImage,
      metaTitle: post.metaTitle ?? '',
      metaDescription: post.metaDescription ?? '',
      keywords: (post.keywords ?? []).join(', ')
    });
    setEditingId(post._id);
    setSlugTouched(true);
    setEditorKey(k => k + 1);
    document.querySelector('#blog-form')?.scrollIntoView({ behavior: 'smooth' });
  };

  const upload = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) return void toast.error(`Image must be ${MAX_IMAGE_MB}MB or smaller.`);
    setBusy(true);
    try {
      set({ coverImage: await blogService.uploadImage(file) });
    } catch (err) {
      toast.error(message(err));
    } finally {
      setBusy(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const data = { ...form, content: content.current, keywords: form.keywords.split(',') };
      if (editingId) await blogService.update(editingId, data);
      else await blogService.create(data);
      toast.success(editingId ? 'Blog updated.' : 'Blog created.');
      reset();
      load();
    } catch (err) {
      toast.error(message(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (post: JournalArticle) => {
    const ok = await confirm({
      title: 'Delete this blog?',
      message: `"${post.title}" will be removed from the website. This cannot be undone.`,
      confirmText: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await blogService.delete(post._id);
      if (editingId === post._id) reset();
      load();
    } catch (err) {
      toast.error(message(err));
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <form id="blog-form" onSubmit={save} className="bg-white p-6 sm:p-8 rounded-3xl border border-forest/15 shadow-sm space-y-4">
          <h2 className="font-serif text-2xl font-bold text-forest">{editingId ? 'Edit Blog' : 'Blog Creation Form'}</h2>

          <Field label="Blog Name *">
            <input
              className={input}
              required
              value={form.title}
              onChange={e => set({ title: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })}
            />
          </Field>

          <Field label="URL Name (auto-generated)" help="Made from the Blog Name. You can change it. Changing it on a published blog changes its web address.">
            <input
              className={input}
              value={form.slug}
              onChange={e => { setSlugTouched(true); set({ slug: e.target.value }); }}
            />
          </Field>

          <div className="space-y-1.5">
            <span className="block text-xs font-bold text-forest">Blog Description *</span>
            <JoditEditor key={editorKey} value={form.content} config={editorConfig} onChange={html => { content.current = html; }} />
            <span className="block text-[11px] text-forest/60">Use the &lt;&gt; (source) button to edit the HTML directly. Scripts are removed when saving.</span>
          </div>

          <Field label="Short Description *" help="One or two sentences, shown on the blog card.">
            <textarea className={input} rows={2} required value={form.excerpt} onChange={e => set({ excerpt: e.target.value })} />
          </Field>

          <Field label={`Blog Image (JPG, PNG, GIF, WEBP)${editingId ? '' : ' *'}`} help={`Max file size: ${MAX_IMAGE_MB}MB`}>
            <input
              className={input}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              onChange={e => { upload(e.target.files?.[0]); e.target.value = ''; }}
            />
          </Field>
          {form.coverImage && <img src={form.coverImage} alt="Selected blog image" className="h-32 rounded-xl object-cover" />}

          <Field label="Category">
            <select className={input} value={form.category} onChange={e => set({ category: e.target.value as JournalArticle['category'] })}>
              {BLOG_CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
          </Field>

          <Field label="Meta Title" help="The title Google shows. Leave empty to use the Blog Name. About 60 characters.">
            <input className={input} value={form.metaTitle} onChange={e => set({ metaTitle: e.target.value })} />
          </Field>
          <Field label="Meta Keywords" help="Separate with commas.">
            <input className={input} value={form.keywords} onChange={e => set({ keywords: e.target.value })} />
          </Field>
          <Field label="Meta Description" help="The text Google shows under the title. Leave empty to use the Short Description. About 155 characters.">
            <textarea className={input} rows={3} value={form.metaDescription} onChange={e => set({ metaDescription: e.target.value })} />
          </Field>

          <div className="flex gap-3">
            <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-xl bg-forest text-sand text-xs font-bold disabled:opacity-50">
              {busy ? 'Please wait...' : editingId ? 'Save Changes' : 'Create Blog'}
            </button>
            {editingId && (
              <button type="button" onClick={reset} className="px-5 py-2.5 rounded-xl border border-forest/20 text-forest text-xs font-bold">
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-forest/15 shadow-sm space-y-4 overflow-x-auto">
          <h2 className="font-serif text-2xl font-bold text-forest">Blog Data</h2>
          <table className="w-full text-xs text-left text-forest">
            <thead className="uppercase text-[10px] tracking-widest text-forest/60">
              <tr>{['#', 'URL Name', 'Blog Name', 'Image', 'Created', 'Actions'].map(h => <th key={h} className="py-2 pr-4">{h}</th>)}</tr>
            </thead>
            <tbody>
              {posts.map((post, i) => (
                <tr key={post._id} className="border-t border-forest/10">
                  <td className="py-3 pr-4">{i + 1}</td>
                  <td className="py-3 pr-4">{post.slug}</td>
                  <td className="py-3 pr-4">{post.title}</td>
                  <td className="py-3 pr-4"><img src={post.coverImage} alt="" className="w-12 h-9 rounded object-cover" /></td>
                  <td className="py-3 pr-4 whitespace-nowrap">{new Date(post.createdAt ?? post.publishedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                  <td className="py-3 whitespace-nowrap">
                    <button type="button" onClick={() => edit(post)} aria-label={`Edit ${post.title}`} className="p-2 hover:text-gold"><Pencil className="w-4 h-4" /></button>
                    <button type="button" onClick={() => remove(post)} aria-label={`Delete ${post.title}`} className="p-2 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!posts.length && <p className="text-xs text-forest/60">No blogs yet.</p>}
        </div>
      </div>
    </AdminLayout>
  );
};
export default AdminBlogPage;
