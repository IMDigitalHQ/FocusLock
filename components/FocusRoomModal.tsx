import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Users, Plus, LogIn, Copy, Check, Loader2, Wifi, WifiOff, Crown, Play } from 'lucide-react';
import { useLocale } from '../hooks/useLocale';
import { focusRoomService, FocusRoom, Participant } from '../lib/focusRooms';

interface FocusRoomModalProps {
    isOpen: boolean;
    onClose: () => void;
    onStartFocus?: () => void;
    // External state from Dashboard (to avoid callback conflicts)
    externalRoom?: FocusRoom | null;
    externalParticipants?: Participant[];
}

type Tab = 'create' | 'join';
type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error';

export const FocusRoomModal: React.FC<FocusRoomModalProps> = ({
    isOpen,
    onClose,
    onStartFocus,
    externalRoom,
    externalParticipants
}) => {
    const { t } = useLocale();
    const [activeTab, setActiveTab] = useState<Tab>('create');
    const [userName, setUserName] = useState('');
    const [roomCode, setRoomCode] = useState('');
    const [internalRoom, setInternalRoom] = useState<FocusRoom | null>(null);
    const [internalParticipants, setInternalParticipants] = useState<Participant[]>([]);
    const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('idle');
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    // Use external state if provided, otherwise use internal
    const currentRoom = externalRoom !== undefined ? externalRoom : internalRoom;
    const participants = externalParticipants !== undefined ? externalParticipants : internalParticipants;

    // Setters that update internal state
    const setCurrentRoom = setInternalRoom;
    const setParticipants = setInternalParticipants;

    // Retrieve stored name from localStorage
    useEffect(() => {
        const storedName = localStorage.getItem('focuslock-username');
        if (storedName) {
            setUserName(storedName);
        }
    }, []);

    // Set up room service callbacks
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

        // Check if already in a room
        const existingRoom = focusRoomService.getRoom();
        if (existingRoom) {
            setCurrentRoom(existingRoom);
            setConnectionStatus('connected');
        } else if (focusRoomService.hasStoredRoom()) {
            // Try to reconnect to stored room after page refresh
            setConnectionStatus('connecting');
            focusRoomService.tryReconnect().then((success) => {
                if (success) {
                    // Get the room after successful reconnect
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
            // Cleanup callbacks
            focusRoomService.onRoomUpdate(() => { });
            focusRoomService.onConnectionChange(() => { });
            focusRoomService.onFocusStart(() => { });
        };
    }, []);

    // Set up sync focus start listener
    useEffect(() => {
        if (onStartFocus) {
            focusRoomService.onFocusStart(() => {
                onStartFocus();
                onClose();
            });
        }
    }, [onStartFocus, onClose]);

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

        // Validate code format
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
            setError(t.focusRooms?.connectionFailed || 'Could not connect to room');
        }
    }, [userName, roomCode, t]);

    const handleLeaveRoom = useCallback(() => {
        focusRoomService.leaveRoom();
        setCurrentRoom(null);
        setParticipants([]);
        setConnectionStatus('idle');
        setRoomCode('');
    }, []);

    const handleCopyCode = useCallback(async () => {
        if (!currentRoom?.code) return;

        try {
            await navigator.clipboard.writeText(currentRoom.code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            // Fallback for older browsers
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

    const formatRoomCode = (code: string): string => {
        // Format as XXX-XXX for readability
        const clean = code.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
        if (clean.length <= 3) return clean;
        return `${clean.slice(0, 3)}-${clean.slice(3)}`;
    };

    const localParticipant = focusRoomService.getLocalParticipant();
    const isHost = focusRoomService.isRoomHost();

    const handleStartTogether = useCallback(() => {
        if (isHost && onStartFocus) {
            focusRoomService.startFocusAll();
            onStartFocus();
            onClose();
        }
    }, [isHost, onStartFocus, onClose]);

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
                            backgroundColor: 'rgba(0, 0, 0, 0.5)',
                            backdropFilter: 'blur(4px)',
                        }}
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, x: '-50%', y: '-50%' }}
                        animate={{ opacity: 1, scale: 1, x: '-50%', y: '-50%' }}
                        exit={{ opacity: 0, scale: 0.95, x: '-50%', y: '-50%' }}
                        transition={{ duration: 0.2 }}
                        className="fixed rounded-xl shadow-2xl z-[120] overflow-hidden flex flex-col"
                        style={{
                            backgroundColor: 'var(--bg-primary)',
                            border: '1px solid var(--border-primary)',
                            top: '50%',
                            left: '50%',
                            transform: 'translate(-50%, -50%)',
                            width: '90vw',
                            maxWidth: '420px',
                            maxHeight: '85vh',
                        }}
                    >
                        {/* Header */}
                        <div
                            className="flex items-center justify-between p-4 border-b flex-shrink-0"
                            style={{ borderColor: 'var(--border-primary)' }}
                        >
                            <div className="flex items-center gap-2">
                                <Users size={20} style={{ color: 'var(--accent)' }} />
                                <h2
                                    className="text-base font-semibold"
                                    style={{ color: 'var(--text-primary)' }}
                                >
                                    {t.focusRooms?.title || 'Focus Room'}
                                </h2>
                            </div>
                            <div className="flex items-center gap-2">
                                {/* Connection Status Indicator */}
                                {connectionStatus === 'connected' && (
                                    <div className="flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-green-500/20 text-green-400">
                                        <Wifi size={12} />
                                        <span>{t.focusRooms?.connected || 'Connected'}</span>
                                    </div>
                                )}
                                {connectionStatus === 'connecting' && (
                                    <div className="flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-yellow-500/20 text-yellow-400">
                                        <Loader2 size={12} className="animate-spin" />
                                        <span>{t.focusRooms?.connecting || 'Connecting...'}</span>
                                    </div>
                                )}
                                <button
                                    onClick={onClose}
                                    className="p-2 rounded-lg transition-colors"
                                    style={{ color: 'var(--text-secondary)' }}
                                    aria-label="Close"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-y-auto p-4">
                            {/* If in a room, show room info */}
                            {currentRoom ? (
                                <div className="space-y-4">
                                    {/* Room Code Display */}
                                    <div
                                        className="p-4 rounded-lg text-center"
                                        style={{ backgroundColor: 'var(--bg-secondary)' }}
                                    >
                                        <p className="text-xs mb-2" style={{ color: 'var(--text-secondary)' }}>
                                            {t.focusRooms?.shareCode || 'Share this code with friends:'}
                                        </p>
                                        <div className="flex items-center justify-center gap-2">
                                            <span
                                                className="text-2xl font-mono font-bold tracking-widest"
                                                style={{ color: 'var(--accent)' }}
                                            >
                                                {formatRoomCode(currentRoom.code)}
                                            </span>
                                            <button
                                                onClick={handleCopyCode}
                                                className="p-2 rounded-lg transition-colors"
                                                style={{
                                                    backgroundColor: 'var(--bg-tertiary)',
                                                    color: copied ? 'var(--success, #22c55e)' : 'var(--text-secondary)',
                                                }}
                                                aria-label="Copy code"
                                            >
                                                {copied ? <Check size={16} /> : <Copy size={16} />}
                                            </button>
                                        </div>
                                    </div>

                                    {/* Participants List */}
                                    <div>
                                        <h3
                                            className="text-xs font-medium mb-3"
                                            style={{ color: 'var(--text-secondary)' }}
                                        >
                                            {t.focusRooms?.participants || 'Participants'} ({participants.length})
                                        </h3>
                                        <div className="space-y-2">
                                            {participants.length === 0 ? (
                                                <p className="text-sm text-center py-4" style={{ color: 'var(--text-muted)' }}>
                                                    {t.focusRooms?.noParticipants || 'No participants yet'}
                                                </p>
                                            ) : (
                                                participants.map((participant) => (
                                                    <div
                                                        key={participant.id}
                                                        className="flex items-center justify-between p-3 rounded-lg"
                                                        style={{ backgroundColor: 'var(--bg-secondary)' }}
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <div
                                                                className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold"
                                                                style={{
                                                                    backgroundColor: participant.isFocusing
                                                                        ? 'var(--accent)'
                                                                        : 'var(--bg-tertiary)',
                                                                    color: participant.isFocusing
                                                                        ? 'white'
                                                                        : 'var(--text-secondary)',
                                                                }}
                                                            >
                                                                {participant.name.charAt(0).toUpperCase()}
                                                            </div>
                                                            <div>
                                                                <div className="flex items-center gap-1">
                                                                    <span
                                                                        className="text-sm font-medium"
                                                                        style={{ color: 'var(--text-primary)' }}
                                                                    >
                                                                        {participant.name}
                                                                    </span>
                                                                    {participant.id === localParticipant?.id && (
                                                                        <span
                                                                            className="text-xs px-1.5 py-0.5 rounded"
                                                                            style={{
                                                                                backgroundColor: 'var(--bg-tertiary)',
                                                                                color: 'var(--text-secondary)',
                                                                            }}
                                                                        >
                                                                            {t.focusRooms?.you || 'You'}
                                                                        </span>
                                                                    )}
                                                                    {participant.isHost && (
                                                                        <Crown size={12} style={{ color: 'var(--accent)' }} />
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div
                                                            className="text-xs px-2 py-1 rounded-full"
                                                            style={{
                                                                backgroundColor: participant.isFocusing
                                                                    ? 'rgba(34, 197, 94, 0.2)'
                                                                    : participant.unlockEndTime && participant.unlockEndTime > Date.now()
                                                                        ? 'rgba(59, 130, 246, 0.2)'
                                                                        : 'var(--bg-tertiary)',
                                                                color: participant.isFocusing
                                                                    ? '#22c55e'
                                                                    : participant.unlockEndTime && participant.unlockEndTime > Date.now()
                                                                        ? '#3b82f6'
                                                                        : 'var(--text-secondary)',
                                                            }}
                                                        >
                                                            {participant.isFocusing
                                                                ? t.focusRooms?.focusing || 'Focusing'
                                                                : participant.unlockEndTime && participant.unlockEndTime > Date.now()
                                                                    ? t.focusRooms?.resting || 'Resting'
                                                                    : t.focusRooms?.idle || 'Waiting'}
                                                        </div>
                                                        {/* Kick button for host */}
                                                        {isHost && !participant.isHost && (
                                                            <button
                                                                onClick={() => focusRoomService.kickParticipant(participant.id)}
                                                                className="p-1 rounded transition-colors hover:bg-red-500/20"
                                                                style={{ color: 'var(--text-secondary)' }}
                                                                title={t.focusRooms?.kick || 'Remove from room'}
                                                            >
                                                                <X size={14} />
                                                            </button>
                                                        )}
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>

                                    {/* Leave Room Button */}
                                    <button
                                        onClick={handleLeaveRoom}
                                        className="w-full p-3 rounded-lg font-medium transition-colors"
                                        style={{
                                            backgroundColor: 'var(--bg-secondary)',
                                            color: 'var(--text-secondary)',
                                            border: '1px solid var(--border-secondary)',
                                        }}
                                    >
                                        <div className="flex items-center justify-center gap-2">
                                            <WifiOff size={16} />
                                            <span>{t.focusRooms?.leaveRoom || 'Leave Room'}</span>
                                        </div>
                                    </button>
                                </div>
                            ) : (
                                /* Not in a room - show create/join tabs */
                                <div className="space-y-4">
                                    {/* Tabs */}
                                    <div
                                        className="flex rounded-lg p-1"
                                        style={{ backgroundColor: 'var(--bg-secondary)' }}
                                    >
                                        <button
                                            onClick={() => setActiveTab('create')}
                                            className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-colors"
                                            style={{
                                                backgroundColor: activeTab === 'create' ? 'var(--bg-tertiary)' : 'transparent',
                                                color: activeTab === 'create' ? 'var(--text-primary)' : 'var(--text-secondary)',
                                            }}
                                        >
                                            <Plus size={16} />
                                            <span>{t.focusRooms?.createRoom || 'Create Room'}</span>
                                        </button>
                                        <button
                                            onClick={() => setActiveTab('join')}
                                            className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-colors"
                                            style={{
                                                backgroundColor: activeTab === 'join' ? 'var(--bg-tertiary)' : 'transparent',
                                                color: activeTab === 'join' ? 'var(--text-primary)' : 'var(--text-secondary)',
                                            }}
                                        >
                                            <LogIn size={16} />
                                            <span>{t.focusRooms?.joinRoom || 'Join Room'}</span>
                                        </button>
                                    </div>

                                    {/* Name Input */}
                                    <div>
                                        <label
                                            className="block text-xs font-medium mb-2"
                                            style={{ color: 'var(--text-secondary)' }}
                                        >
                                            {t.focusRooms?.yourName || 'Your Name'}
                                        </label>
                                        <input
                                            type="text"
                                            value={userName}
                                            onChange={(e) => setUserName(e.target.value)}
                                            placeholder={t.focusRooms?.namePlaceholder || 'Enter your name'}
                                            className="w-full p-3 rounded-lg text-sm outline-none transition-colors"
                                            style={{
                                                backgroundColor: 'var(--bg-secondary)',
                                                border: '1px solid var(--border-secondary)',
                                                color: 'var(--text-primary)',
                                            }}
                                            maxLength={20}
                                        />
                                    </div>

                                    {/* Join Room - Code Input */}
                                    {activeTab === 'join' && (
                                        <div>
                                            <label
                                                className="block text-xs font-medium mb-2"
                                                style={{ color: 'var(--text-secondary)' }}
                                            >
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
                                                className="w-full p-3 rounded-lg text-sm font-mono uppercase tracking-widest text-center outline-none transition-colors"
                                                style={{
                                                    backgroundColor: 'var(--bg-secondary)',
                                                    border: '1px solid var(--border-secondary)',
                                                    color: 'var(--text-primary)',
                                                }}
                                                maxLength={7}
                                            />
                                        </div>
                                    )}

                                    {/* Error Message */}
                                    {error && (
                                        <div
                                            className="p-3 rounded-lg text-sm"
                                            style={{
                                                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                                color: '#ef4444',
                                            }}
                                        >
                                            {error}
                                        </div>
                                    )}

                                    {/* Action Button */}
                                    <button
                                        onClick={activeTab === 'create' ? handleCreateRoom : handleJoinRoom}
                                        disabled={
                                            connectionStatus === 'connecting' ||
                                            !userName.trim() ||
                                            (activeTab === 'join' && roomCode.replace(/-/g, '').length !== 6)
                                        }
                                        className="w-full p-3 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                        style={{
                                            backgroundColor: 'var(--accent)',
                                            color: 'white',
                                        }}
                                    >
                                        {connectionStatus === 'connecting' ? (
                                            <div className="flex items-center justify-center gap-2">
                                                <Loader2 size={16} className="animate-spin" />
                                                <span>{t.focusRooms?.connecting || 'Connecting...'}</span>
                                            </div>
                                        ) : activeTab === 'create' ? (
                                            <div className="flex items-center justify-center gap-2">
                                                <Plus size={16} />
                                                <span>{t.focusRooms?.create || 'Create'}</span>
                                            </div>
                                        ) : (
                                            <div className="flex items-center justify-center gap-2">
                                                <LogIn size={16} />
                                                <span>{t.focusRooms?.join || 'Join'}</span>
                                            </div>
                                        )}
                                    </button>
                                </div>
                            )}
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};

