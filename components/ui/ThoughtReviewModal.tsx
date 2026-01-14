import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Zap, Check } from 'lucide-react';
import { useStore } from '../../store';
import { useLocale } from '../../hooks/useLocale';
import type { ThoughtDump } from '../../types';

interface ThoughtReviewModalProps {
    isOpen: boolean;
    onClose: () => void;
    thoughts: ThoughtDump[];
}

export const ThoughtReviewModal: React.FC<ThoughtReviewModalProps> = ({ isOpen, onClose, thoughts }) => {
    const { markThoughtReviewed, clearReviewedThoughts } = useStore();
    const { t } = useLocale();

    const unreviewedThoughts = thoughts.filter((t) => !t.reviewed);
    const hasReviewedThoughts = thoughts.some((t) => t.reviewed);

    const formatTime = (timestamp: number) => {
        const date = new Date(timestamp);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    const handleClose = () => {
        // Auto-clear reviewed thoughts when closing
        if (hasReviewedThoughts) {
            clearReviewedThoughts();
        }
        onClose();
    };

    if (!isOpen || thoughts.length === 0) return null;

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        onClick={handleClose}
                        className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50"
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        transition={{ duration: 0.3, ease: 'easeOut' }}
                        className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-md z-50"
                    >
                        <div className="bg-zinc-900/95 border border-zinc-700 rounded-2xl shadow-2xl overflow-hidden">
                            {/* Header */}
                            <div className="bg-gradient-to-r from-amber-950/40 to-zinc-900/60 border-b border-zinc-800 p-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center">
                                            <Zap className="w-5 h-5 text-amber-500" />
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-semibold text-zinc-100">
                                                {t?.thoughtDump?.title || 'Captured Thoughts'}
                                            </h3>
                                            <p className="text-xs text-zinc-500">
                                                {unreviewedThoughts.length > 0 
                                                    ? `${unreviewedThoughts.length} ${t?.thoughtDump?.toReview || 'to review'}`
                                                    : t?.thoughtDump?.allReviewed || 'All reviewed'}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={handleClose}
                                        className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-zinc-800 transition-colors text-zinc-500 hover:text-zinc-300"
                                        aria-label="Close"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>
                            </div>

                            {/* Content */}
                            <div className="p-4 max-h-[60vh] overflow-y-auto">
                                <p className="text-sm text-zinc-400 mb-4 leading-relaxed">
                                    {t?.thoughtDump?.reviewMessage || 'Here are the thoughts you captured during your session. Review them and mark as done.'}
                                </p>

                                {/* Thoughts List */}
                                <div className="space-y-2">
                                    <AnimatePresence mode="popLayout">
                                        {thoughts.map((thought) => (
                                            <motion.div
                                                key={thought.id}
                                                layout
                                                initial={{ opacity: 0, x: -10 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                exit={{ opacity: 0, x: 10, height: 0 }}
                                                className={`flex items-start gap-3 p-3 rounded-xl transition-colors ${
                                                    thought.reviewed
                                                        ? 'bg-zinc-800/30 opacity-50'
                                                        : 'bg-zinc-800/50'
                                                }`}
                                            >
                                                <button
                                                    onClick={() => markThoughtReviewed(thought.id)}
                                                    disabled={thought.reviewed}
                                                    className={`flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                                                        thought.reviewed
                                                            ? 'bg-amber-500/20 border-amber-500/50 text-amber-500'
                                                            : 'border-zinc-600 hover:border-amber-500 hover:bg-amber-500/10 text-transparent hover:text-amber-500'
                                                    }`}
                                                    aria-label={thought.reviewed ? 'Reviewed' : 'Mark as reviewed'}
                                                >
                                                    {thought.reviewed && <Check size={14} strokeWidth={3} />}
                                                </button>

                                                <div className="flex-1 min-w-0">
                                                    <p
                                                        className={`text-sm leading-relaxed ${
                                                            thought.reviewed ? 'text-zinc-600 line-through' : 'text-zinc-300'
                                                        }`}
                                                    >
                                                        {thought.content}
                                                    </p>
                                                    <span className="text-[10px] text-zinc-600 font-mono mt-1 block">
                                                        {formatTime(thought.capturedAt)}
                                                    </span>
                                                </div>
                                            </motion.div>
                                        ))}
                                    </AnimatePresence>
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="border-t border-zinc-800 p-4">
                                <button
                                    onClick={handleClose}
                                    className="w-full py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl font-medium transition-colors"
                                >
                                    {unreviewedThoughts.length > 0 
                                        ? (t?.thoughtDump?.allDone ? 'Sluiten' : 'Close')
                                        : t?.thoughtDump?.allDone || 'All Done'}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};
