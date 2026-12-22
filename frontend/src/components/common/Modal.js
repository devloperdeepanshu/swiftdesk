import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

function Modal({ open, onClose, title, subtitle, size = 'md', children }) {
  const { pathname } = useLocation();
  const isLight = /^\/(app|m|track)(\/|$)/.test(pathname);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') onClose?.();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const widths = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return (
    <AnimatePresence>
      {open && (
        <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto ${isLight ? 'sd-light !bg-transparent' : ''}`}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`fixed inset-0 ${isLight ? 'bg-slate-900/40' : 'bg-black/70'} backdrop-blur-sm`}
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            className={`relative w-full ${widths[size] || widths.md} ${
              isLight
                ? 'bg-white border border-orange-100 rounded-3xl shadow-2xl text-slate-800'
                : 'bg-navy-850 border border-subtle rounded-2xl shadow-card text-slate-100'
            } max-h-[90vh] flex flex-col overflow-hidden`}
          >
            <div
              className={`flex items-start justify-between gap-4 px-5 py-4 border-b ${
                isLight ? 'border-slate-100' : 'border-subtle'
              } shrink-0`}
            >
              <div>
                <h3 className={`text-lg font-extrabold ${isLight ? 'text-slate-900' : 'text-white'}`}>{title}</h3>
                {subtitle && (
                  <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className={`p-1.5 rounded-xl transition ${
                  isLight
                    ? 'text-slate-400 hover:text-slate-800 hover:bg-slate-100'
                    : 'text-slate-400 hover:text-white hover:bg-white/10'
                }`}
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default Modal;
