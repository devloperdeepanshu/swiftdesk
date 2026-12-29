import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

/** Native mobile bottom sheet / desktop dialog that strictly inherits --qrm-* theme tokens. */
function QrSheet({ open, onClose, title, subtitle, size = 'md', children }) {
  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKey(e) {
      if (e.key === 'Escape') onClose?.();
    }
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const maxW = size === 'sm' ? 'sm:max-w-md' : 'sm:max-w-lg';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 32, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
            className={`qrm-sheet relative w-full ${maxW} rounded-t-[26px] sm:rounded-[26px] max-h-[90vh] flex flex-col overflow-hidden`}
          >
            {/* Mobile grab indicator */}
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
              <span
                className="w-10 h-1 rounded-full"
                style={{ background: 'var(--qrm-border-strong)' }}
              />
            </div>

            <div
              className="flex items-start justify-between gap-4 px-5 pt-3 pb-3.5 shrink-0"
              style={{ borderBottom: '1px solid var(--qrm-border)' }}
            >
              <div className="min-w-0">
                <h3 className="qrm-heading text-lg font-extrabold leading-tight truncate">
                  {title}
                </h3>
                {subtitle && (
                  <p className="text-xs font-medium mt-0.5" style={{ color: 'var(--qrm-muted)' }}>
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="qrm-btn-soft qrm-focus w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 pb-7 sm:pb-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default QrSheet;
