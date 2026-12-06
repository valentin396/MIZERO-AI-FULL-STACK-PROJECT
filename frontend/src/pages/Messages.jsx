import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';
import ChatThread from '../components/ChatThread.jsx';
import { timeAgo } from '../lib/categories.js';
import { useLanguage } from '../services/language.jsx';
import { NAV_HEIGHT } from '../components/Nav.jsx';

const initials = (n = '?') => n.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

export default function Messages() {
  const { id } = useParams();
  const { t, lang } = useLanguage();
  const [list, setList] = useState(null);

  const load = useCallback(() => {
    api.get('/conversations').then((r) => setList(r.data)).catch(() => setList([]));
  }, []);
  useEffect(() => { load(); const timer = setInterval(load, 8000); return () => clearInterval(timer); }, [load]);

  return (
    <div className="flex bg-white" style={{ height: `calc(100vh - ${NAV_HEIGHT}px)` }}>
      <aside className={`${id ? 'hidden lg:flex' : 'flex'} w-full lg:w-80 xl:w-96 shrink-0 flex-col border-r border-line`}>
        <div className="px-5 py-4 border-b border-line">
          <h1 className="text-xl font-extrabold">{t('msg_title')}</h1>
          <p className="text-xs text-ink/50">{t('msg_sub')}</p>
        </div>
        <div className="flex-1 overflow-y-auto scroll-soft">
          {list === null && <p className="p-6 text-sm text-ink/40">{t('loading')}</p>}
          {list && list.length === 0 && (
            <div className="p-8 text-center">
              <div className="text-4xl mb-2">💬</div>
              <p className="font-bold mb-1">{t('msg_empty_title')}</p>
              <p className="text-sm text-ink/60 mb-4">{t('msg_empty_sub')}</p>
              <Link to="/dashboard/matches" className="btn-primary">{t('msg_see_matches')}</Link>
            </div>
          )}
          {list?.map((c) => {
            const active = String(c.id) === id;
            const item = c.my_role === 'owner' ? c.found_item : c.lost_item;
            return (
              <Link key={c.id} to={`/dashboard/messages/${c.id}`}
                className={`flex gap-3 px-5 py-3.5 border-b border-line/70 transition ${active ? 'bg-hills/10' : 'hover:bg-paper'}`}>
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-hills-light to-hills-dark text-white grid place-items-center font-bold text-sm shrink-0">{initials(c.other_user.name)}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2">
                    <p className="font-bold truncate">{c.other_user.name}</p>
                    <span className="text-[11px] text-ink/40 shrink-0">{timeAgo(c.last_message?.created_at || c.updated_at, t, lang)}</span>
                  </div>
                  <p className="text-xs text-hills-dark truncate">{item?.title}</p>
                  <div className="flex justify-between gap-2 mt-0.5">
                    <p className={`text-sm truncate ${c.unread ? 'text-ink font-semibold' : 'text-ink/55'}`}>
                      {c.last_message ? (c.last_message.image_url && !c.last_message.body ? t('msg_photo') : c.last_message.body) : t('msg_no_messages')}
                    </p>
                    {c.unread > 0 && <span className="bg-clay text-white text-[11px] font-bold rounded-full min-w-5 h-5 px-1.5 grid place-items-center">{c.unread}</span>}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </aside>
      <section className={`${id ? 'flex' : 'hidden lg:flex'} flex-1 min-w-0 flex-col`}>
        {id ? <ChatThread key={id} conversationId={id} onRead={load} /> : (
          <div className="flex-1 grid place-items-center chat-bg text-center p-8">
            <div className="card p-8 max-w-sm"><div className="text-5xl mb-3">🤝</div>
              <p className="font-extrabold text-lg">{t('msg_pick_title')}</p>
              <p className="text-sm text-ink/60">{t('msg_pick_sub')}</p></div>
          </div>
        )}
      </section>
    </div>
  );
}
