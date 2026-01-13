import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Zap, Check } from 'lucide-react';
import { useStore } from '../../store';
import { useLocale } from '../../hooks/useLocale';

interface ThoughtDumpInputProps {
    isOpen: boolean;
    onClose: () => void;
}

export const ThoughtDumpInput: React.FC<ThoughtDumpInputProps> = ({ isOpen, onClose }) => {
    const { addThoughtDump } = useStore();
    const { t } = useLocale();
    const [value, setValue] = useState('');
    const [showConfirmation, setShowConfirmation] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    // Focus input when opened
    useEffect(() => {
        if (isOpen && inputRef.current) {
            // Small delay to ensure animation has started
            setTimeout(() => inputRef.current?.focus(), 50);
        }
    }, [isOpen]);

    // Reset state when closed
    useEffect(() => {
        if (!isOpen) {
            setValue('');
            setShowConfirmation(false);
        }
    }, [isOpen]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!value.trim()) return;

        addThoughtDump(value);
        setValue('');
        setShowConfirmation(true);

        // Auto-close after confirmation
        setTimeout(() => {
            setShowConfirmation(false);
            onClose();
        }, 600);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
            onClose();
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.15 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
                    />

                    {/* Input Container */}
                    <motion.div
                        initial={{ opacity: 0, x: '-50%', y: '-60%', scale: 0.95 }}
                        animate={{ opacity: 1, x: '-50%', y: '-50%', scale: 1 }}
                        exit={{ opacity: 0, x: '-50%', y: '-60%', scale: 0.95 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                        className="fixed top-1/2 left-1/2 w-[90%] max-w-sm z-50"
                    >
                        <div className="bg-zinc-900/95 border border-zinc-700 rounded-2xl p-4 shadow-2xl">
                            <AnimatePresence mode="wait">
                                {showConfirmation ? (
                                    <motion.div
                                        key="confirmation"
                                        initial={{ opacity: 0, scale: 0.9 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.9 }}
                                        className="flex items-center justify-center gap-2 py-3 text-zinc-300"
                                    >
                                        <Zap className="w-5 h-5 text-amber-400" />
                                        <span className="text-sm font-medium">{t?.thoughtDump?.captured || 'Captured!'}</span>
                                    </motion.div>
                                ) : (
                                    <motion.form
                                        key="input"
                                        initial={{ opacity: 1 }}
                                        exit={{ opacity: 0 }}
                                        onSubmit={handleSubmit}
                                        className="space-y-3"
                                    >
                                        {/* Header */}
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <Zap className="w-4 h-4 text-amber-500" />
                                                <span className="text-sm text-zinc-300 font-light">
                                                    {t?.thoughtDump?.capture || 'Capture Thought'}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={onClose}
                                                className="text-zinc-600 hover:text-zinc-400 transition-colors"
                                            >
                                                <X size={16} />
                                            </button>
                                        </div>

                                        {/* Input */}
                                        <textarea
                                            ref={inputRef as any}
                                            value={value}
                                            onChange={(e) => setValue(e.target.value)}
                                            onKeyDown={handleKeyDown}
                                            placeholder={t?.thoughtDump?.placeholder || "What's on your mind?"}
                                            className="w-full bg-zinc-800/50 border border-zinc-700 rounded-xl px-4 py-3 text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-zinc-600 transition-colors resize-none"
                                            autoComplete="off"
                                            rows={3}
                                        />

                                        {/* Actions */}
                                        <div className="flex items-center justify-between gap-3">
                                            <p className="text-[10px] text-zinc-600 flex-1">
                                                {t?.thoughtDump?.hint || 'Press Enter or click Save'}
                                            </p>
                                            <button
                                                type="submit"
                                                disabled={!value.trim()}
                                                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:bg-zinc-800 disabled:text-zinc-600 text-zinc-950 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 disabled:cursor-not-allowed"
                                            >
                                                <Check size={14} />
                                                {t?.thoughtDump?.save || 'Save'}
                                            </button>
                                        </div>

                                        {/* Helper text */}
                                        <p className="text-[10px] text-zinc-600 text-center pt-1">
                                            {t?.thoughtDump?.reviewLater || 'Review these after your session'}
                                        </p>
                                    </motion.form>
                                )}
                            </AnimatePresence>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};

