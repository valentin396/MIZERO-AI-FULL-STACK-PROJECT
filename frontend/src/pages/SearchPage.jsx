import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCategories } from '../services/rwanda.js';
import { useLanguage } from '../services/language.jsx';
import api from '../services/api';
import ItemCard from '../components/ItemCard.jsx';

export default function SearchPage() {
  const { t } = useLanguage();
  const categories = useCategories();
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState(() => searchParams.get('q') || '');
  const [status, setStatus] = useState(() => searchParams.get('status') || '');
  const [category, setCategory] = useState(() => searchParams.get('category') || '');
  const [items, setItems] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchItems = useCallback(() => {
    setLoading(true);
    const params = {};
    if (q) params.q = q;
    if (status) params.status = status;
    if (category) params.category = category;
    api.get('/items', { params }).then((res) => setItems(res.data)).finally(() => setLoading(false));
  }, [q, status, category]);

  useEffect(() => {
    const timer = setTimeout(fetchItems, 300);
    return () => clearTimeout(timer);
  }, [fetchItems]);

  // Keeps filters in sync if the URL's query string changes while this page
  // is already mounted (e.g. clicking a category link from elsewhere without
  // a full navigation, or browser back/forward).
  useEffect(() => {
    setQ(searchParams.get('q') || '');
    setStatus(searchParams.get('status') || '');
    setCategory(searchParams.get('category') || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()]);

  const hasFilters = Boolean(q || status || category);

  function clearFilters() {
    setQ('');
    setStatus('');
    setCategory('');
  }

  return (
    <div>
      <div className="hero-bg border-b border-line">
        <div className="max-w-6xl mx-auto px-6 py-10">
      <p className="eyebrow mb-1">{t('nav_browse')}</p>
      <h1 className="text-3xl font-extrabold mb-5">{t('search_title')}</h1>
      <div className="card p-3 flex flex-wrap gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search_placeholder')}
          className="input flex-1 min-w-[220px]" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input !w-auto">
          <option value="">{t('all_statuses')}</option>
          <option value="LOST">{t('filter_lost')}</option>
          <option value="FOUND">{t('filter_found')}</option>
          <option value="RECOVERED">{t('stat_recovered')}</option>
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="input !w-auto">
          <option value="">{t('all_categories')}</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
        </div>
      </div>
      <div className="max-w-6xl mx-auto px-6 py-10">
      {loading || items === null ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="animate-pulse card overflow-hidden">
              <div className="w-full h-36 bg-paper" />
              <div className="px-4 py-3 space-y-2">
                <div className="h-3 w-16 bg-paper rounded" />
                <div className="h-4 w-3/4 bg-paper rounded" />
                <div className="h-3 w-1/2 bg-paper rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="card flex flex-col items-center text-center py-14">
          <span className="text-4xl mb-3">🔍</span>
          <p className="font-semibold text-ink/70 mb-4">{t('no_results')}</p>
          {hasFilters && (
            <button onClick={clearFilters} className="btn-ghost">
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
      </div>
    </div>
  );
}
