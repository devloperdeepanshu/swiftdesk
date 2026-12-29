import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BellRing, Volume2, VolumeX, X } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';

const ASSIST_WORDS = { waiter: 'वेटर बुला रहे हैं', water: 'पानी चाहिए', bill: 'बिल चाहिए' };
const SOUND_KEY = 'swiftdesk_alert_sound';

const MODE_LABELS = { on: 'Bell + voice', bell: 'Bell only', off: 'Alerts muted' };

function readSoundPref() {
  try {
    const saved = localStorage.getItem(SOUND_KEY);
    return MODE_LABELS[saved] ? saved : 'on';
  } catch (e) {
    return 'on';
  }
}

function orderAlert(order) {
  const where = order.tableNumber ? `टेबल ${order.tableNumber}` : 'टेकअवे';
  const dishes = (order.items || []).map((i) => `${i.quantity} ${i.name}`).join(', ');
  return {
    key: order._id,
    kind: 'order',
    title: order.tableNumber ? `Table ${order.tableNumber}: new order` : 'New takeaway order',
    detail: dishes,
    // Dish names are left out of speech: a Hindi voice mispronounces English menu names.
    speech: `${where} से नया ऑर्डर`,
  };
}

/** Rings until a new order is accepted, and announces it aloud. Lives above the routes so it survives page changes. */
function StaffAlerts() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { socket } = useSocket();
  const [alerts, setAlerts] = useState([]);
  const [mode, setMode] = useState(readSoundPref);
  const audioRef = useRef(null);
  // Never make noise on customer pages, even when this browser is also logged in as staff.
  const onStaffScreen = isAuthenticated && pathname.startsWith('/app');
  const soundRef = useRef(false);
  soundRef.current = mode !== 'off' && onStaffScreen;
  const voiceRef = useRef(false);
  voiceRef.current = mode === 'on' && onStaffScreen;
  const dismissed = useRef(new Set());

  // Browsers only allow audio after the user has touched the page.
  useEffect(() => {
    const unlock = () => {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioRef.current) audioRef.current = new Ctx();
      audioRef.current.resume();
    };
    window.addEventListener('pointerdown', unlock);
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  const chime = useCallback(() => {
    const ctx = audioRef.current;
    if (!soundRef.current || !ctx || ctx.state !== 'running') return;
    [880, 1175].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = ctx.currentTime + i * 0.18;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.3, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.36);
    });
  }, []);

  const speak = useCallback((text) => {
    if (!voiceRef.current || !window.speechSynthesis) return;
    const msg = new SpeechSynthesisUtterance(text);
    msg.lang = 'hi-IN';
    window.speechSynthesis.speak(msg);
  }, []);

  const userId = user?.id || user?._id;
  const role = user?.role;

  useEffect(() => {
    if (!isAuthenticated) setAlerts([]);
  }, [isAuthenticated]);

  useEffect(() => {
    if (!onStaffScreen || alerts.length === 0) window.speechSynthesis?.cancel();
  }, [onStaffScreen, alerts.length]);

  useEffect(() => {
    if (!socket) return undefined;
    const push = (alert) => {
      setAlerts((prev) => [...prev.filter((a) => a.key !== alert.key), alert]);
      chime();
      speak(alert.speech);
    };
    const onNew = (order) => {
      if (order.status !== 'pending' || String(order.createdByUserId) === String(userId)) return;
      push(orderAlert(order));
    };
    const onUpdated = (order) => {
      if (order.status !== 'pending') setAlerts((prev) => prev.filter((a) => a.key !== order._id));
    };
    const onAssist = ({ key, type, tableNumber }) => {
      if (role === 'kitchen') return;
      push({
        key,
        kind: 'assist',
        tableNumber,
        type,
        title: type === 'bill' ? `Table ${tableNumber}: Bill chahiye` : `Table ${tableNumber}: ${type}`,
        detail: type === 'bill' ? 'Customer wants the bill right away' : 'Customer is waiting',
        speech: `टेबल ${tableNumber}, ${ASSIST_WORDS[type] || type}`,
      });
    };
    const onAssistResolved = ({ key, tableNumber, type }) => {
      setAlerts((prev) =>
        prev.filter((a) => {
          if (a.kind !== 'assist') return true;
          if (type === 'all') return String(a.tableNumber) !== String(tableNumber);
          return a.key !== key && !(String(a.tableNumber) === String(tableNumber) && a.type === type);
        })
      );
    };
    // After a reload or reconnect, pick up orders that are still unaccepted.
    const resync = () => {
      api
        .get('/orders?status=pending&limit=20')
        .then((res) => {
          const recent = Date.now() - 2 * 60 * 60 * 1000;
          const pending = (res.data.data || []).filter(
            (o) =>
              String(o.createdByUserId) !== String(userId) &&
              new Date(o.createdAt).getTime() > recent &&
              !dismissed.current.has(o._id)
          );
          setAlerts((prev) => [...prev.filter((a) => a.kind !== 'order'), ...pending.map(orderAlert)]);
        })
        .catch(() => {});
    };
    socket.on('order:new', onNew);
    socket.on('order:updated', onUpdated);
    socket.on('assist:new', onAssist);
    socket.on('assist:resolved', onAssistResolved);
    socket.on('joined:restaurant', resync);
    return () => {
      socket.off('order:new', onNew);
      socket.off('order:updated', onUpdated);
      socket.off('assist:new', onAssist);
      socket.off('assist:resolved', onAssistResolved);
      socket.off('joined:restaurant', resync);
    };
  }, [socket, userId, role, chime, speak]);

  useEffect(() => {
    if (alerts.length === 0) return undefined;
    const id = setInterval(chime, 6000);
    return () => clearInterval(id);
  }, [alerts.length, chime]);

  if (!onStaffScreen) return null;

  function toggleSound() {
    const next = { on: 'bell', bell: 'off', off: 'on' }[mode];
    setMode(next);
    try {
      localStorage.setItem(SOUND_KEY, next);
    } catch (e) {
      /* preference only */
    }
    if (next !== 'on') window.speechSynthesis?.cancel();
  }

  return (
    <div className="fixed bottom-24 lg:bottom-4 right-4 z-40 w-[min(20rem,calc(100vw-2rem))] flex flex-col items-end gap-2 print:hidden">
      <div className="max-h-[45vh] overflow-y-auto w-full space-y-2">
        {alerts.map((a) => (
          <div key={a.key} className="flex items-start gap-2 p-3 rounded-2xl bg-white border-2 border-amber-400 shadow-xl text-slate-800">
            <BellRing className="w-5 h-5 text-amber-600 shrink-0 animate-bounce" />
            <button type="button" onClick={() => navigate(a.kind === 'order' ? '/app/kds' : '/app/tables')} className="flex-1 text-left min-w-0">
              <p className="text-sm font-semibold">{a.title}</p>
              <p className="text-xs text-slate-500 truncate">{a.detail}</p>
            </button>
            <button type="button" aria-label="Dismiss" onClick={() => {
              dismissed.current.add(a.key);
              setAlerts((prev) => prev.filter((x) => x.key !== a.key));
            }} className="p-1 text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
      <button type="button" onClick={toggleSound} className="px-3 py-2 rounded-full bg-white border border-slate-200 shadow text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
        {mode !== 'off' ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        {MODE_LABELS[mode]}
      </button>
    </div>
  );
}

export default StaffAlerts;
