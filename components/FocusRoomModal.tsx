import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Users, Copy, Check, Loader2, Wifi, WifiOff, Crown, Zap, Coffee, UserPlus, LogOut, ChevronRight, ChevronLeft, Share2 } from 'lucide-react';
import { useLocale } from '../hooks/useLocale';
import { focusRoomService, FocusRoom, Participant } from '../lib/focusRooms';

interface FocusRoomModalProps {
    isOpen: boolean;
    onClose: () => void;
    onStartFocus?: () => void;
    externalRoom?: FocusRoom | null;
    externalParticipants?: Participant[];
}

type View = 'menu' | 'create' | 'join';
type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error';

export const FocusRoomModal: React.FC<FocusRoomModalProps> = ({
    isOpen,
    onClose,
    onStartFocus,
    externalRoom,
    externalParticipants
}) => {
    const { t } = useLocale();
    const [view, setView] = useState<View>('menu');
    const [userName, setUserName] = useState('');
    const [roomCode, setRoomCode] = useState('');
    const [internalRoom, setInternalRoom] = useState<FocusRoom | null>(null);
    const [internalParticipants, setInternalParticipants] = useState<Participant[]>([]);
    const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('idle');
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [shared, setShared] = useState(false);

    const currentRoom = externalRoom !== undefined ? externalRoom : internalRoom;
    const participants = externalParticipants !== undefined ? externalParticipants : internalParticipants;

    const setCurrentRoom = setInternalRoom;
    const setParticipants = setInternalParticipants;

    useEffect(() => {
        const storedName = localStorage.getItem('focuslock-username');
        if (storedName) {
            setUserName(storedName);
        }

        // Check for room code in URL parameters
        const urlParams = new URLSearchParams(window.location.search);
        const urlRoomCode = urlParams.get('room');

        if (urlRoomCode && urlRoomCode.length === 6) {
            // Set room code and switch to join view
            setRoomCode(formatRoomCode(urlRoomCode));
            setView('join');

            // Auto-join if user already has a name
            if (storedName && storedName.trim()) {
                // Small delay to let the view render
                setTimeout(() => {
                    const cleanCode = urlRoomCode.trim().toUpperCase().replace(/[^A-Z2-9]/g, '');
                    if (cleanCode.length === 6) {
                        setConnectionStatus('connecting');
                        focusRoomService.joinRoom(cleanCode, storedName.trim())
                            .then(() => {
                                setConnectionStatus('connected');
                                // Clean URL
                                window.history.replaceState({}, '', window.location.pathname);
                            })
                            .catch((err) => {
                                setConnectionStatus('error');
                                const errorMessage = err instanceof Error ? err.message : '';
                                if (errorMessage === 'connection_timeout') {
                                    setError(t.focusRooms?.connectionTimeout || 'Connection timed out');
                                } else if (errorMessage === 'room_not_found') {
                                    setError(t.focusRooms?.roomNotFound || 'Room not found');
                                } else {
                                    setError(t.focusRooms?.connectionFailed || 'Could not connect');
                                }
                            });
                    }
                }, 100);
            } else {
                // Open modal with room code if user name is not set
                setRoomCode(formatRoomCode(urlRoomCode));
                setView('join');
            }
        }
    }, []);

    useEffect(() => {
        focusRoomService.onRoomUpdate((room, parts) => {
            setCurrentRoom(room);
            setParticipants(parts);
        });

        focusRoomService.onConnectionChange((status, err) => {
            setConnectionStatus(status);
            if (err) {
                setError(err);
            }
        });

        const existingRoom = focusRoomService.getRoom();
        if (existingRoom) {
            setCurrentRoom(existingRoom);
            setConnectionStatus('connected');
        } else if (focusRoomService.hasStoredRoom()) {
            setConnectionStatus('connecting');
            focusRoomService.tryReconnect().then((success) => {
                if (success) {
                    const room = focusRoomService.getRoom();
                    if (room) {
                        setCurrentRoom(room);
                        setParticipants(room.participants);
                    }
                } else {
                    setConnectionStatus('idle');
                }
            });
        }

        return () => {
            focusRoomService.onRoomUpdate(() => { });
            focusRoomService.onConnectionChange(() => { });
        };
    }, []);

    const handleCreateRoom = useCallback(async () => {
        if (!userName.trim()) return;

        setError(null);
        setConnectionStatus('connecting');
        localStorage.setItem('focuslock-username', userName.trim());

        try {
            const { room, code } = await focusRoomService.createRoom(userName.trim());
            setCurrentRoom(room);
            setRoomCode(code);
            setConnectionStatus('connected');
        } catch (err) {
            setConnectionStatus('error');
            setError(t.focusRooms?.connectionFailed || 'Could not create room');
        }
    }, [userName, t]);

    const handleJoinRoom = useCallback(async () => {
        if (!userName.trim() || !roomCode.trim()) return;

        const cleanCode = roomCode.trim().toUpperCase().replace(/[^A-Z2-9]/g, '');
        if (cleanCode.length !== 6) {
            setError(t.focusRooms?.invalidCode || 'Invalid code');
            return;
        }

        setError(null);
        setConnectionStatus('connecting');
        localStorage.setItem('focuslock-username', userName.trim());

        try {
            await focusRoomService.joinRoom(cleanCode, userName.trim());
            setConnectionStatus('connected');
        } catch (err) {
            setConnectionStatus('error');
            // Show specific error message based on error type
            const errorMessage = err instanceof Error ? err.message : '';
            if (errorMessage === 'connection_timeout') {
                setError(t.focusRooms?.connectionTimeout || 'Connection timed out');
            } else if (errorMessage === 'room_not_found') {
                setError(t.focusRooms?.roomNotFound || 'Room not found');
            } else {
                setError(t.focusRooms?.connectionFailed || 'Could not connect to room');
            }
        }
    }, [userName, roomCode, t]);

    const handleLeaveRoom = useCallback(() => {
        focusRoomService.leaveRoom();
        setCurrentRoom(null);
        setParticipants([]);
        setConnectionStatus('idle');
        setRoomCode('');
        setView('menu');
    }, []);

    const handleCopyCode = useCallback(async () => {
        if (!currentRoom?.code) return;

        try {
            await navigator.clipboard.writeText(currentRoom.code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            const input = document.createElement('input');
            input.value = currentRoom.code;
            document.body.appendChild(input);
            input.select();
            document.execCommand('copy');
            document.body.removeChild(input);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    }, [currentRoom]);

    const handleShareRoom = useCallback(async () => {
        if (!currentRoom?.code) return;

        const shareUrl = `${window.location.origin}${window.location.pathname}?room=${currentRoom.code}`;
        const shareData = {
            title: 'Join my Focus Room',
            text: `Join me in FocusLock! Use code: ${formatRoomCode(currentRoom.code)}`,
            url: shareUrl,
        };

        try {
            if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
                await navigator.share(shareData);
                setShared(true);
                setTimeout(() => setShared(false), 2000);
            } else {
                // Fallback: copy link to clipboard
                await navigator.clipboard.writeText(shareUrl);
                setShared(true);
                setTimeout(() => setShared(false), 2000);
            }
        } catch (err) {
            // Fallback: copy link to clipboard
            try {
                await navigator.clipboard.writeText(shareUrl);
                setShared(true);
                setTimeout(() => setShared(false), 2000);
            } catch (clipErr) {
                const input = document.createElement('input');
                input.value = shareUrl;
                document.body.appendChild(input);
                input.select();
                document.execCommand('copy');
                document.body.removeChild(input);
                setShared(true);
                setTimeout(() => setShared(false), 2000);
            }
        }
    }, [currentRoom]);

    const formatRoomCode = (code: string): string => {
        const clean = code.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
        if (clean.length <= 3) return clean;
        return `${clean.slice(0, 3)}-${clean.slice(3)}`;
    };

    const localParticipant = focusRoomService.getLocalParticipant();
    const isHost = focusRoomService.isRoomHost();

    // Get participant status info
    const getParticipantStatus = (participant: Participant) => {
        const now = Date.now();
        if (participant.isFocusing && participant.focusStartTime) {
            const elapsed = Math.floor((now - participant.focusStartTime) / 1000);
            const mins = Math.floor(elapsed / 60);
            const secs = elapsed % 60;
            return {
                label: `${mins}:${secs.toString().padStart(2, '0')}`,
                color: '#22c55e',
                bgColor: 'rgba(34, 197, 94, 0.15)',
                icon: Zap,
            };
        }
        if (participant.unlockEndTime && participant.unlockEndTime > now) {
            const remaining = Math.floor((participant.unlockEndTime - now) / 1000);
            const mins = Math.floor(remaining / 60);
            const secs = remaining % 60;
            return {
                label: `${mins}:${secs.toString().padStart(2, '0')}`,
                color: '#f97316',
                bgColor: 'rgba(249, 115, 22, 0.15)',
                icon: Coffee,
            };
        }
        return {
            label: t.focusRooms?.idle || 'Idle',
            color: 'var(--text-muted)',
            bgColor: 'var(--bg-tertiary)',
            icon: null,
        };
    };

    // Update time every second when in room view
    const [, setTick] = useState(0);
    useEffect(() => {
        if (!currentRoom) return;
        const interval = setInterval(() => setTick(t => t + 1), 1000);
        return () => clearInterval(interval);
    }, [currentRoom]);

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 z-[110]"
                        style={{
                            backgroundColor: 'rgba(0, 0, 0, 0.6)',
                            backdropFilter: 'blur(8px)',
                        }}
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, x: '-50%', y: '-50%' }}
                        animate={{ opacity: 1, scale: 1, x: '-50%', y: '-50%' }}
                        exit={{ opacity: 0, scale: 0.95, x: '-50%', y: '-50%' }}
                        transition={{ duration: 0.2 }}
                        className="fixed rounded-2xl shadow-2xl z-[120] overflow-hidden flex flex-col"
                        style={{
                            backgroundColor: 'var(--bg-primary)',
                            border: '1px solid var(--border-primary)',
                            top: '50%',
                            left: '50%',
                            width: '90vw',
                            maxWidth: '380px',
                            maxHeight: '85vh',
                        }}
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--border-primary)' }}>
                            <div className="flex items-center gap-3">
                                <div
                                    className="w-9 h-9 rounded-xl flex items-center justify-center"
                                    style={{ backgroundColor: 'var(--accent)', opacity: 0.9 }}
                                >
                                    <Users size={18} className="text-white" />
                                </div>
                                <div>
                                    <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                                        {t.focusRooms?.title || 'Focus Room'}
                                    </h2>
                                    {currentRoom && (
                                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                            {participants.length} {t.focusRooms?.online || 'online'}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <button
                                onClick={onClose}
                                className="p-2 rounded-xl transition-colors hover:bg-zinc-800/50"
                                style={{ color: 'var(--text-secondary)' }}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-y-auto">
                            <AnimatePresence mode="wait">
                                {/* === CONNECTED TO ROOM === */}
                                {currentRoom ? (
                                    <motion.div
                                        key="room"
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -10 }}
                                        className="p-5 space-y-5"
                                    >
                                        {/* Room Code Card */}
                                        <div
                                            className="relative overflow-hidden rounded-xl p-4"
                                            style={{ backgroundColor: 'var(--bg-secondary)' }}
                                        >
                                            <div className="absolute inset-0 opacity-5" style={{
                                                background: 'linear-gradient(135deg, var(--accent) 0%, transparent 60%)'
                                            }} />
                                            <p className="text-xs mb-2 relative" style={{ color: 'var(--text-muted)' }}>
                                                {t.focusRooms?.shareCode || 'Share code'}
                                            </p>
                                            <div className="flex items-center justify-between relative">
                                                <span
                                                    className="text-3xl font-mono font-bold tracking-[0.2em]"
                                                    style={{ color: 'var(--text-primary)' }}
                                                >
                                                    {formatRoomCode(currentRoom.code)}
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        onClick={handleShareRoom}
                                                        className="flex items-center gap-2 px-3 py-2 rounded-lg transition-all"
                                                        style={{
                                                            backgroundColor: shared ? 'rgba(59, 130, 246, 0.2)' : 'var(--bg-tertiary)',
                                                            color: shared ? '#3b82f6' : 'var(--text-secondary)',
                                                        }}
                                                        title={t.focusRooms?.shareRoom || 'Share room'}
                                                    >
                                                        {shared ? <Check size={16} /> : <Share2 size={16} />}
                                                        <span className="text-xs font-medium">
                                                            {shared ? t.focusRooms?.shared || 'Shared!' : t.focusRooms?.share || 'Share'}
                                                        </span>
                                                    </button>
                                                    <button
                                                        onClick={handleCopyCode}
                                                        className="flex items-center gap-2 px-3 py-2 rounded-lg transition-all"
                                                        style={{
                                                            backgroundColor: copied ? 'rgba(34, 197, 94, 0.2)' : 'var(--bg-tertiary)',
                                                            color: copied ? '#22c55e' : 'var(--text-secondary)',
                                                        }}
                                                    >
                                                        {copied ? <Check size={16} /> : <Copy size={16} />}
                                                        <span className="text-xs font-medium">
                                                            {copied ? t.focusRooms?.copied || 'Copied!' : t.focusRooms?.copyCode || 'Copy'}
                                                        </span>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Participants */}
                                        <div>
                                            <h3 className="text-xs font-medium mb-3 uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                                                {t.focusRooms?.participants || 'Participants'}
                                            </h3>
                                            <div className="space-y-2">
                                                {participants.map((participant) => {
                                                    const status = getParticipantStatus(participant);
                                                    const StatusIcon = status.icon;
                                                    const isYou = participant.id === localParticipant?.id;

                                                    return (
                                                        <div
                                                            key={participant.id}
                                                            className="flex items-center justify-between p-3 rounded-xl transition-colors"
                                                            style={{
                                                                backgroundColor: isYou ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                                                                border: isYou ? '1px solid var(--border-secondary)' : 'none',
                                                            }}
                                                        >
                                                            <div className="flex items-center gap-3">
                                                                {/* Avatar */}
                                                                <div
                                                                    className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold relative"
                                                                    style={{
                                                                        backgroundColor: status.bgColor,
                                                                        color: status.color,
                                                                    }}
                                                                >
                                                                    {participant.name.charAt(0).toUpperCase()}
                                                                    {participant.isHost && (
                                                                        <div
                                                                            className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center"
                                                                            style={{ backgroundColor: 'var(--accent)' }}
                                                                        >
                                                                            <Crown size={10} className="text-white" />
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                {/* Name & Status */}
                                                                <div>
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                                                                            {participant.name}
                                                                        </span>
                                                                        {isYou && (
                                                                            <span
                                                                                className="text-[10px] px-1.5 py-0.5 rounded-md font-medium"
                                                                                style={{
                                                                                    backgroundColor: 'var(--accent)',
                                                                                    color: 'white',
                                                                                }}
                                                                            >
                                                                                {t.focusRooms?.you || 'You'}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    {participant.currentTaskTitle && participant.isFocusing ? (
                                                                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                                                            {participant.currentTaskTitle}
                                                                        </p>
                                                                    ) : participant.tasksCompleted > 0 && (
                                                                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                                                            {participant.tasksCompleted} {t.focusRooms?.tasksCompleted || 'tasks'}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            {/* Status Badge */}
                                                            <div className="flex items-center gap-2">
                                                                <div
                                                                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium"
                                                                    style={{
                                                                        backgroundColor: status.bgColor,
                                                                        color: status.color,
                                                                    }}
                                                                >
                                                                    {StatusIcon && <StatusIcon size={12} />}
                                                                    <span className="font-mono">{status.label}</span>
                                                                </div>

                                                                {/* Kick button */}
                                                                {isHost && !participant.isHost && (
                                                                    <button
                                                                        onClick={() => focusRoomService.kickParticipant(participant.id)}
                                                                        className="p-1.5 rounded-lg transition-colors hover:bg-red-500/20"
                                                                        style={{ color: 'var(--text-muted)' }}
                                                                        title={t.focusRooms?.kick || 'Remove'}
                                                                    >
                                                                        <X size={14} />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {/* Leave Button */}
                                        <button
                                            onClick={handleLeaveRoom}
                                            className="w-full flex items-center justify-center gap-2 p-3 rounded-xl font-medium transition-colors hover:bg-red-500/10"
                                            style={{
                                                backgroundColor: 'transparent',
                                                color: '#ef4444',
                                                border: '1px solid rgba(239, 68, 68, 0.3)',
                                            }}
                                        >
                                            <LogOut size={16} />
                                            <span>{t.focusRooms?.leaveRoom || 'Leave Room'}</span>
                                        </button>
                                    </motion.div>

                                ) : view === 'menu' ? (
                                    /* === MAIN MENU === */
                                    <motion.div
                                        key="menu"
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -10 }}
                                        className="p-5 space-y-3"
                                    >
                                        {/* Description */}
                                        <p className="text-sm text-center mb-4" style={{ color: 'var(--text-secondary)' }}>
                                            {t.focusRooms?.focusTogetherDesc || 'Focus together with friends in real-time'}
                                        </p>

                                        {/* Create Room Option */}
                                        <button
                                            onClick={() => setView('create')}
                                            className="w-full p-4 rounded-xl text-left transition-colors"
                                            style={{
                                                backgroundColor: 'var(--bg-secondary)',
                                                border: '1px solid var(--border-secondary)',
                                            }}
                                        >
                                            <div className="flex items-center gap-4">
                                                <div
                                                    className="w-12 h-12 rounded-xl flex items-center justify-center"
                                                    style={{ backgroundColor: 'var(--accent)' }}
                                                >
                                                    <Users size={22} className="text-white" />
                                                </div>
                                                <div className="flex-1">
                                                    <h3 className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                                                        {t.focusRooms?.createRoom || 'Create Room'}
                                                    </h3>
                                                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                                                        {t.focusRooms?.createRoomDesc || 'Start a new focus session'}
                                                    </p>
                                                </div>
                                                <ChevronRight size={20} style={{ color: 'var(--text-muted)' }} />
                                            </div>
                                        </button>

                                        {/* Join Room Option */}
                                        <button
                                            onClick={() => setView('join')}
                                            className="w-full p-4 rounded-xl text-left transition-colors"
                                            style={{
                                                backgroundColor: 'var(--bg-secondary)',
                                                border: '1px solid var(--border-secondary)',
                                            }}
                                        >
                                            <div className="flex items-center gap-4">
                                                <div
                                                    className="w-12 h-12 rounded-xl flex items-center justify-center"
                                                    style={{ backgroundColor: 'var(--bg-tertiary)' }}
                                                >
                                                    <UserPlus size={22} style={{ color: 'var(--text-secondary)' }} />
                                                </div>
                                                <div className="flex-1">
                                                    <h3 className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                                                        {t.focusRooms?.joinRoom || 'Join Room'}
                                                    </h3>
                                                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                                                        {t.focusRooms?.joinRoomDesc || 'Enter a room code'}
                                                    </p>
                                                </div>
                                                <ChevronRight size={20} style={{ color: 'var(--text-muted)' }} />
                                            </div>
                                        </button>
                                    </motion.div>

                                ) : (
                                    /* === CREATE / JOIN FORM === */
                                    <motion.div
                                        key="form"
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -10 }}
                                        className="p-5 space-y-4"
                                    >
                                        {/* Back button */}
                                        <button
                                            onClick={() => { setView('menu'); setError(null); }}
                                            className="flex items-center gap-1 text-sm transition-colors"
                                            style={{ color: 'var(--text-secondary)' }}
                                        >
                                            <ChevronLeft size={16} />
                                            {view === 'create' ? t.focusRooms?.createRoom : t.focusRooms?.joinRoom}
                                        </button>

                                        {/* Name Input */}
                                        <div>
                                            <label className="block text-xs font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
                                                {t.focusRooms?.yourName || 'Your Name'}
                                            </label>
                                            <input
                                                type="text"
                                                value={userName}
                                                onChange={(e) => setUserName(e.target.value)}
                                                placeholder={t.focusRooms?.namePlaceholder || 'Enter your name'}
                                                className="w-full p-3.5 rounded-xl text-sm outline-none transition-all focus:ring-2 focus:ring-blue-500/30"
                                                style={{
                                                    backgroundColor: 'var(--bg-secondary)',
                                                    border: '1px solid var(--border-secondary)',
                                                    color: 'var(--text-primary)',
                                                }}
                                                maxLength={20}
                                                autoFocus={view === 'create'}
                                            />
                                        </div>

                                        {/* Room Code Input (Join only) */}
                                        {view === 'join' && (
                                            <div>
                                                <label className="block text-xs font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
                                                    {t.focusRooms?.roomCode || 'Room Code'}
                                                </label>
                                                <input
                                                    type="text"
                                                    value={roomCode}
                                                    onChange={(e) => {
                                                        const formatted = formatRoomCode(e.target.value);
                                                        setRoomCode(formatted);
                                                        setError(null);
                                                    }}
                                                    placeholder="ABC-123"
                                                    className="w-full p-3.5 rounded-xl text-lg font-mono uppercase tracking-[0.3em] text-center outline-none transition-all focus:ring-2 focus:ring-blue-500/30"
                                                    style={{
                                                        backgroundColor: 'var(--bg-secondary)',
                                                        border: '1px solid var(--border-secondary)',
                                                        color: 'var(--text-primary)',
                                                    }}
                                                    maxLength={7}
                                                    autoFocus
                                                />
                                            </div>
                                        )}

                                        {/* Error Message */}
                                        {error && (
                                            <motion.div
                                                initial={{ opacity: 0, y: -5 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                className="p-3 rounded-xl text-sm"
                                                style={{
                                                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                                    color: '#ef4444',
                                                    border: '1px solid rgba(239, 68, 68, 0.2)',
                                                }}
                                            >
                                                {error}
                                            </motion.div>
                                        )}

                                        {/* Action Button */}
                                        <button
                                            onClick={view === 'create' ? handleCreateRoom : handleJoinRoom}
                                            disabled={
                                                connectionStatus === 'connecting' ||
                                                !userName.trim() ||
                                                (view === 'join' && roomCode.replace(/-/g, '').length !== 6)
                                            }
                                            className="w-full p-4 rounded-xl font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none hover:scale-[1.02]"
                                            style={{
                                                backgroundColor: 'var(--accent)',
                                                color: 'white',
                                            }}
                                        >
                                            {connectionStatus === 'connecting' ? (
                                                <div className="flex items-center justify-center gap-2">
                                                    <Loader2 size={18} className="animate-spin" />
                                                    <span>{t.focusRooms?.connecting || 'Connecting...'}</span>
                                                </div>
                                            ) : (
                                                <span>
                                                    {view === 'create'
                                                        ? t.focusRooms?.createRoom || 'Create Room'
                                                        : t.focusRooms?.joinRoom || 'Join Room'
                                                    }
                                                </span>
                                            )}
                                        </button>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        {/* Connection Status Footer (when connected) */}
                        {currentRoom && (
                            <div
                                className="px-5 py-3 border-t flex items-center justify-center gap-2"
                                style={{
                                    borderColor: 'var(--border-primary)',
                                    backgroundColor: 'var(--bg-secondary)',
                                }}
                            >
                                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                    {t.focusRooms?.connected || 'Connected'}
                                </span>
                            </div>
                        )}
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};
