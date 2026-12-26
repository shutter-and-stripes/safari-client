// Admin screen for the public "Upcoming Tours" cards: the form on top, the list of tours below.
import React, { useEffect, useState } from 'react';
import { ExternalLink, Pencil, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { useToast } from '../../components/common/Toast';
import { useConfirm } from '../../components/common/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import { blogService, cmsService } from '../../services/api';
import { slugify } from '../../lib/blog';
import { fetchTours, TOURS_KEY, TourStatus, UpcomingTour } from '../../lib/upcomingTours';

const EMPTY = {
  title: '',
  tagline: '',
  status: 'enquiry' as TourStatus,
  highlights: '',
  dates: '',
  poster: '',
  instagram: 'https://www.instagram.com/stories/highlights/18118800712963632/'
};

const MAX_IMAGE_MB = 5;
const input = 'w-full px-3 py-2.5 bg-white border border-forest/15 rounded-xl text-xs text-forest focus:outline-none focus:ring-2 focus:ring-forest/30';

const lines = (v: string) => v.split('\n').map(l => l.trim()).filter(Boolean);
// One departure per line: "12–14 Feb 2027 | Valentine Canopy Escape". The part after | is optional.
const parseDates = (v: string) =>
  lines(v).map(line => {
    const [label, ...note] = line.split('|');
    return { label: label.trim(), note: note.join('|').trim() || undefined };
  }).filter(d => d.label);

const Field: React.FC<{ label: string; help?: string; children: React.ReactNode }> = ({ label, help, children }) => (
  <label className="block space-y-1.5">
    <span className="block text-xs font-bold text-forest">{label}</span>
    {children}
    {help && <span className="block text-[11px] text-forest/60">{help}</span>}
  </label>
);

export const AdminToursPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [tours, setTours] = useState<UpcomingTour[] | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const message = (err: any) => err?.response?.data?.message || err?.message || 'Something went wrong. Please try again.';
  const set = (changes: Partial<typeof EMPTY>) => setForm(f => ({ ...f, ...changes }));

  useEffect(() => {
    if (isAdmin) fetchTours().then(setTours).catch(err => toast.error(message(err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const reset = () => {
    setForm(EMPTY);
    setEditingSlug(null);
  };

  // Applies the change to a fresh copy of the list, so another admin's recent edit is kept.
  // shortcut: two saves in the same second can still overwrite each other; move to a table if several people edit at once.
  const change = async (update: (current: UpcomingTour[]) => UpcomingTour[], done: string) => {
    setBusy(true);
    try {
      const next = update(await fetchTours());
      await cmsService.updateContent(TOURS_KEY, { tours: next });
      setTours(next);
      toast.success(done);
      return true;
    } catch (err) {
      toast.error(message(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const edit = (tour: UpcomingTour) => {
    setForm({
      title: tour.title,
      tagline: tour.tagline,
      status: tour.status ?? 'enquiry',
      highlights: tour.highlights.join('\n'),
      dates: tour.dates.map(d => (d.note ? `${d.label} | ${d.note}` : d.label)).join('\n'),
      poster: tour.poster,
      instagram: tour.instagram
    });
    setEditingSlug(tour.slug);
    document.querySelector('#tour-form')?.scrollIntoView({ behavior: 'smooth' });
  };

  const upload = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) return void toast.error(`Image must be ${MAX_IMAGE_MB}MB or smaller.`);
    setBusy(true);
    try {
      set({ poster: await blogService.uploadImage(file) });
    } catch (err) {
      toast.error(message(err));
    } finally {
      setBusy(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const fields = {
      title: form.title.trim(),
      tagline: form.tagline.trim(),
      status: form.status,
      highlights: lines(form.highlights),
      dates: parseDates(form.dates),
      poster: form.poster,
      instagram: form.instagram.trim()
    };
    if (!fields.title || !fields.highlights.length || !fields.dates.length) {
      return void toast.error('Add a tour name, at least one highlight and at least one departure date.');
    }
    if (!fields.poster) return void toast.error('Upload a poster image.');

    const ok = await change(current => {
      if (editingSlug) {
        if (!current.some(t => t.slug === editingSlug)) throw new Error('This tour was removed by someone else. Cancel and add it again.');
        return current.map(t => (t.slug === editingSlug ? { ...t, ...fields } : t));
      }
      // The slug is the tour's web address, so it must be unique and never changes after creation.
      const base = slugify(fields.title) || 'tour';
      let slug = base;
      for (let n = 2; current.some(t => t.slug === slug); n++) slug = `${base}-${n}`;
      return [...current, { slug, dest: slug, ...fields }];
    }, editingSlug ? 'Tour updated on the website.' : 'Tour added to the website.');
    if (ok) reset();
  };

  const setStatus = (tour: UpcomingTour, status: TourStatus) =>
    change(
      current => current.map(t => (t.slug === tour.slug ? { ...t, status } : t)),
      status === 'sold_out' ? `${tour.title} is now Sold Out.` : `${tour.title} is open for enquiry.`
    ).then(ok => { if (ok && editingSlug === tour.slug) set({ status }); });

  const remove = async (tour: UpcomingTour) => {
    const ok = await confirm({
      title: 'Remove this tour?',
      message: `"${tour.title}" will be removed from the website. This cannot be undone.`,
      confirmText: 'Remove',
      danger: true
    });
    if (!ok) return;
    if (await change(current => current.filter(t => t.slug !== tour.slug), 'Tour removed from the website.') && editingSlug === tour.slug) reset();
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <form id="tour-form" onSubmit={save} className="bg-white p-6 sm:p-8 rounded-3xl border border-forest/15 shadow-sm space-y-4">
          <h2 className="font-serif text-2xl font-bold text-forest">{editingSlug ? 'Edit Tour' : 'Add a Tour'}</h2>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Field label="Tour Name *">
              <input className={input} required value={form.title} onChange={e => set({ title: e.target.value })} />
            </Field>
            <Field label="Short Line" help="Shown in gold under the name on the tour's page.">
              <input className={input} value={form.tagline} onChange={e => set({ tagline: e.target.value })} />
            </Field>
            <Field label="Highlights *" help="One per line, for example: 2 Nights / 3 Days">
              <textarea className={input} rows={5} required value={form.highlights} onChange={e => set({ highlights: e.target.value })} />
            </Field>
            <Field label="Departure Dates *" help="One per line. To add a note, put it after a | sign: 12–14 Feb 2027 | Valentine Escape">
              <textarea className={input} rows={5} required value={form.dates} onChange={e => set({ dates: e.target.value })} />
            </Field>
            <Field label="Status" help="Enquiry shows the Explore Now button and enquiry form. Sold Out replaces both.">
              <select className={input} value={form.status} onChange={e => set({ status: e.target.value as TourStatus })}>
                <option value="enquiry">Open for Enquiry</option>
                <option value="sold_out">Sold Out</option>
              </select>
            </Field>
            <Field label="Instagram Link *">
              <input className={input} type="url" pattern="https?://.*" title="A web address starting with https://" required value={form.instagram} onChange={e => set({ instagram: e.target.value })} />
            </Field>
          </div>

          <Field label={`Poster (JPG, PNG, GIF, WEBP)${editingSlug ? '' : ' *'}`} help={`Tall 3:4 posters fit best. Max file size: ${MAX_IMAGE_MB}MB. The card shows this image, so its text must match the details above.`}>
            <input
              className={input}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              onChange={e => { upload(e.target.files?.[0]); e.target.value = ''; }}
            />
          </Field>
          {form.poster && <img src={form.poster} alt="Selected tour poster" className="h-48 aspect-[3/4] rounded-xl object-cover" />}

          <div className="flex gap-3">
            <button type="submit" disabled={busy || !tours} className="px-5 py-2.5 rounded-xl bg-forest text-sand text-xs font-bold disabled:opacity-50">
              {busy ? 'Please wait...' : editingSlug ? 'Save Changes' : 'Add Tour'}
            </button>
            {editingSlug && (
              <button type="button" onClick={reset} className="px-5 py-2.5 rounded-xl border border-forest/20 text-forest text-xs font-bold">
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-forest/15 shadow-sm space-y-4 overflow-x-auto">
          <h2 className="font-serif text-2xl font-bold text-forest">Tours on the Website</h2>
          <table className="w-full text-xs text-left text-forest">
            <thead className="uppercase text-[10px] tracking-widest text-forest/60">
              <tr>{['Poster', 'Tour', 'Dates', 'Status', 'Actions'].map(h => <th key={h} className="py-2 pr-4">{h}</th>)}</tr>
            </thead>
            <tbody>
              {tours?.map(tour => (
                <tr key={tour.slug} className="border-t border-forest/10">
                  <td className="py-3 pr-4"><img src={tour.poster} alt="" className="w-12 h-16 rounded object-cover" /></td>
                  <td className="py-3 pr-4">
                    <span className="block font-bold">{tour.title}</span>
                    <span className="text-forest/60">{tour.tagline}</span>
                  </td>
                  <td className="py-3 pr-4">{tour.dates.map(d => <span key={d.label} className="block whitespace-nowrap">{d.label}</span>)}</td>
                  <td className="py-3 pr-4">
                    <select
                      aria-label={`Status of ${tour.title}`}
                      disabled={busy}
                      value={tour.status ?? 'enquiry'}
                      onChange={e => setStatus(tour, e.target.value as TourStatus)}
                      className={`px-2.5 py-1.5 rounded-lg border font-bold disabled:opacity-50 ${tour.status === 'sold_out' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}
                    >
                      <option value="enquiry">Open for Enquiry</option>
                      <option value="sold_out">Sold Out</option>
                    </select>
                  </td>
                  <td className="py-3 whitespace-nowrap">
                    <a href={`/upcoming-tours/${tour.slug}`} target="_blank" rel="noreferrer" aria-label={`View ${tour.title} on the website`} className="inline-block p-2 hover:text-gold"><ExternalLink className="w-4 h-4" /></a>
                    <button type="button" disabled={busy} onClick={() => edit(tour)} aria-label={`Edit ${tour.title}`} className="p-2 hover:text-gold"><Pencil className="w-4 h-4" /></button>
                    <button type="button" disabled={busy} onClick={() => remove(tour)} aria-label={`Remove ${tour.title}`} className="p-2 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!tours && <p className="text-xs text-forest/60">Loading tours...</p>}
          {tours?.length === 0 && <p className="text-xs text-forest/60">No tours yet. The homepage section stays hidden until you add one.</p>}
        </div>
      </div>
    </AdminLayout>
  );
};
export default AdminToursPage;
