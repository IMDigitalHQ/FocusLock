/**
 * Focus Rooms - Real-time P2P Focus Session Sharing
 * Uses PeerJS (WebRTC) for serverless peer-to-peer communication
 */

import Peer, { DataConnection } from 'peerjs';
import { v4 as uuidv4 } from 'uuid';

// ==================== TYPES ====================

export interface Participant {
    id: string;
    peerId: string;
    name: string;
    isHost: boolean;
    isFocusing: boolean;
    focusStartTime: number | null;
    tasksCompleted: number;
    lastSeen: number;
    unlockEndTime: number | null;
    currentTaskTitle?: string | null;
}

export interface SharedTask {
    id: string;
    title: string;
    durationMinutes: number;
    assignedTo: string; // participant ID
    assignedToName: string;
    sharedBy: string; // participant ID who shared it
    sharedByName: string;
    status: 'pending' | 'accepted' | 'rejected';
    createdAt: number;
    subtasks?: string[]; // Array of subtask IDs
    isSubtask?: boolean;
    parentTaskId?: string; // ID of parent task if this is a subtask
}

export interface FocusRoom {
    id: string;
    code: string; // 6-char alphanumeric code
    hostPeerId: string;
    createdAt: number;
    participants: Participant[];
    sharedTasks: SharedTask[];
}

export interface RoomMessage {
    type: 'join' | 'leave' | 'focus_update' | 'sync_request' | 'sync_response' | 'heartbeat'
    | 'share_task' | 'task_response' | 'remove_task' | 'kick' | 'session_breached' | 'session_finished_early';
    senderId: string;
    senderName: string;
    payload?: {
        isFocusing?: boolean;
        focusStartTime?: number | null;
        tasksCompleted?: number;
        unlockEndTime?: number | null;
        currentTaskTitle?: string | null;
        participants?: Participant[];
        room?: FocusRoom;
        // Task sharing
        task?: SharedTask;
        taskId?: string;
        accepted?: boolean;
        // Task removal
        removedTaskId?: string;
        // Kick participant
        kickedParticipantId?: string;
    };
    timestamp: number;
}

type RoomEventCallback = (room: FocusRoom | null, participants: Participant[]) => void;
type ConnectionCallback = (status: 'connecting' | 'connected' | 'disconnected' | 'error', error?: string) => void;
type TaskReceivedCallback = (task: SharedTask) => void;
type SessionBreachedCallback = (participantName: string) => void;
type SessionFinishedEarlyCallback = (participantName: string) => void;

// ==================== ROOM CODE GENERATION ====================

/**
 * Generate a 6-character room code (e.g., "A3X7K2")
 */
function generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Exclude confusing chars (0, O, 1, I)
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

/**
 * Convert room code to PeerJS peer ID
 */
function codeToPeerId(code: string): string {
    return `focuslock-room-${code.toUpperCase()}`;
}

// ==================== FOCUS ROOM SERVICE ====================

const ROOM_STORAGE_KEY = 'focuslock-room-state';

// ICE servers for better NAT traversal (especially important for iOS)
const ICE_SERVERS: RTCIceServer[] = [
    // Google's public STUN servers
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    // Twilio's public STUN server
    { urls: 'stun:global.stun.twilio.com:3478' },
];

// Connection timeout (longer for mobile/iOS which can have slower WebRTC handshakes)
const CONNECTION_TIMEOUT_MS = 25000;

interface StoredRoomState {
    roomCode: string;
    userName: string;
    isHost: boolean;
    participantId: string;
}

class FocusRoomService {
    private peer: Peer | null = null;
    private connections: Map<string, DataConnection> = new Map();
    private currentRoom: FocusRoom | null = null;
    private localParticipant: Participant | null = null;
    private isHost: boolean = false;

    private roomCallback: RoomEventCallback | null = null;
    private connectionCallback: ConnectionCallback | null = null;
    private taskReceivedCallback: TaskReceivedCallback | null = null;
    private sessionBreachedCallback: SessionBreachedCallback | null = null;
    private sessionFinishedEarlyCallback: SessionFinishedEarlyCallback | null = null;

    private heartbeatInterval: number | null = null;
    private readonly HEARTBEAT_INTERVAL_MS = 5000;
    private readonly PARTICIPANT_TIMEOUT_MS = 15000;
    
    private syncPollInterval: number | null = null;
    private readonly SYNC_POLL_INTERVAL_MS = 3000; // Poll for sync every 3 seconds
    
    private reconnectAttempts = 0;
    private readonly MAX_RECONNECT_ATTEMPTS = 3;
    private isReconnecting = false;

    constructor() {
        this.setupLifecycleListeners();
    }

    // ==================== PERSISTENCE ====================

    private saveRoomState(): void {
        if (!this.currentRoom || !this.localParticipant) return;

        const state: StoredRoomState = {
            roomCode: this.currentRoom.code,
            userName: this.localParticipant.name,
            isHost: this.isHost,
            participantId: this.localParticipant.id,
        };

        try {
            localStorage.setItem(ROOM_STORAGE_KEY, JSON.stringify(state));
        } catch (e) {
        }
    }

    private clearRoomState(): void {
        try {
            localStorage.removeItem(ROOM_STORAGE_KEY);
        } catch (e) {
            // Ignore
        }
    }

    private getStoredRoomState(): StoredRoomState | null {
        try {
            const stored = localStorage.getItem(ROOM_STORAGE_KEY);
            if (stored) {
                return JSON.parse(stored);
            }
        } catch (e) {
        }
        return null;
    }

    /**
     * Attempt to rejoin a room after page refresh or app restart
     */
    async tryReconnect(): Promise<boolean> {
        if (this.isReconnecting) return false;
        
        const stored = this.getStoredRoomState();
        if (!stored) return false;
        
        this.isReconnecting = true;
        this.reconnectAttempts++;
        
        try {
            // First cleanup any existing connections
            this.cleanupConnections();
            
            if (stored.isHost) {
                // Recreate room as host with same room code
                const peerId = codeToPeerId(stored.roomCode);
                await this.recreateRoomAsHost(stored.roomCode, stored.userName, peerId);
            } else {
                // Rejoin as guest
                await this.joinRoom(stored.roomCode, stored.userName);
            }
            
            this.reconnectAttempts = 0;
            this.isReconnecting = false;
            return true;
        } catch (e) {
            this.isReconnecting = false;
            
            // If we've exceeded max attempts, clear the stored state
            if (this.reconnectAttempts >= this.MAX_RECONNECT_ATTEMPTS) {
                this.clearRoomState();
                this.reconnectAttempts = 0;
            }
            return false;
        }
    }
    
    /**
     * Recreate room as host after reconnection
     */
    private async recreateRoomAsHost(code: string, userName: string, peerId: string): Promise<void> {
        this.connectionCallback?.('connecting');
        
        return new Promise((resolve, reject) => {
            this.peer = new Peer(peerId, {
                debug: 1,
                config: { iceServers: ICE_SERVERS },
            });

            this.peer.on('open', (id) => {
                this.isHost = true;
                this.localParticipant = {
                    id: uuidv4(),
                    peerId: id,
                    name: userName,
                    isHost: true,
                    isFocusing: false,
                    focusStartTime: null,
                    tasksCompleted: 0,
                    lastSeen: Date.now(),
                    unlockEndTime: null,
                };

                this.currentRoom = {
                    id: uuidv4(),
                    code,
                    hostPeerId: id,
                    createdAt: Date.now(),
                    participants: [this.localParticipant],
                    sharedTasks: [],
                };

                this.setupHostListeners();
                this.startHeartbeat();
                this.saveRoomState();
                this.connectionCallback?.('connected');
                this.roomCallback?.(this.currentRoom, this.currentRoom.participants);

                resolve();
            });

            this.peer.on('error', (err) => {
                this.connectionCallback?.('error', err.message);
                reject(err);
            });

            this.peer.on('disconnected', () => {
                this.connectionCallback?.('disconnected');
            });
        });
    }

    /**
     * Check if there's a stored room to reconnect to
     */
    hasStoredRoom(): boolean {
        return this.getStoredRoomState() !== null;
    }

    /**
     * Set callback for room updates
     */
    onRoomUpdate(callback: RoomEventCallback): void {
        this.roomCallback = callback;
    }

    /**
     * Set callback for connection status changes
     */
    onConnectionChange(callback: ConnectionCallback): void {
        this.connectionCallback = callback;
    }

    /**
     * Create a new Focus Room (becomes host)
     */
    async createRoom(userName: string): Promise<{ room: FocusRoom; code: string }> {
        const code = generateRoomCode();
        const peerId = codeToPeerId(code);

        this.connectionCallback?.('connecting');

        return new Promise((resolve, reject) => {
            this.peer = new Peer(peerId, {
                debug: 1,
                config: { iceServers: ICE_SERVERS },
            });

            this.peer.on('open', (id) => {
                this.isHost = true;
                this.localParticipant = {
                    id: uuidv4(),
                    peerId: id,
                    name: userName,
                    isHost: true,
                    isFocusing: false,
                    focusStartTime: null,
                    tasksCompleted: 0,
                    lastSeen: Date.now(),
                    unlockEndTime: null,
                };

                this.currentRoom = {
                    id: uuidv4(),
                    code,
                    hostPeerId: id,
                    createdAt: Date.now(),
                    participants: [this.localParticipant],
                    sharedTasks: [],
                };

                this.setupHostListeners();
                this.startHeartbeat();
                this.saveRoomState();
                this.connectionCallback?.('connected');
                this.roomCallback?.(this.currentRoom, this.currentRoom.participants);

                resolve({ room: this.currentRoom, code });
            });

            this.peer.on('error', (err) => {
                this.connectionCallback?.('error', err.message);
                reject(err);
            });

            this.peer.on('disconnected', () => {
                this.connectionCallback?.('disconnected');
            });
        });
    }

    /**
     * Join an existing Focus Room
     * Includes retry logic for iOS/mobile which can have slower WebRTC handshakes
     */
    async joinRoom(code: string, userName: string, maxRetries = 2): Promise<FocusRoom> {
        let lastError: Error | null = null;

        for (let attempt = 0; attempt <= maxRetries; attempt++) {
            try {
                return await this.attemptJoinRoom(code, userName);
            } catch (error) {
                lastError = error as Error;
                // Clean up before retry
                this.cleanup();

                if (attempt < maxRetries) {
                    // Wait a bit before retrying (exponential backoff)
                    await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
                }
            }
        }

        throw lastError || new Error('Failed to join room');
    }

    /**
     * Single attempt to join a room
     */
    private async attemptJoinRoom(code: string, userName: string): Promise<FocusRoom> {
        const hostPeerId = codeToPeerId(code.toUpperCase());

        this.connectionCallback?.('connecting');

        return new Promise((resolve, reject) => {
            this.peer = new Peer({
                debug: 1,
                config: { iceServers: ICE_SERVERS },
            });

            this.peer.on('open', (id) => {
                this.isHost = false;
                this.localParticipant = {
                    id: uuidv4(),
                    peerId: id,
                    name: userName,
                    isHost: false,
                    isFocusing: false,
                    focusStartTime: null,
                    tasksCompleted: 0,
                    lastSeen: Date.now(),
                    unlockEndTime: null,
                };

                // Connect to host
                const conn = this.peer!.connect(hostPeerId, { reliable: true });

                conn.on('open', () => {
                    this.connections.set(hostPeerId, conn);

                    // Send join message
                    this.sendMessage(conn, {
                        type: 'join',
                        senderId: this.localParticipant!.id,
                        senderName: userName,
                        timestamp: Date.now(),
                    });

                    // Request room sync
                    this.sendMessage(conn, {
                        type: 'sync_request',
                        senderId: this.localParticipant!.id,
                        senderName: userName,
                        timestamp: Date.now(),
                    });
                });

                conn.on('data', (data) => {
                    this.handleMessage(data as RoomMessage, conn);
                });

                conn.on('close', () => {
                    this.connections.delete(hostPeerId);
                    this.connectionCallback?.('disconnected');
                });

                conn.on('error', () => {
                    reject(new Error('room_not_found'));
                });

                // Wait for sync response (longer timeout for iOS/mobile)
                const timeout = setTimeout(() => {
                    reject(new Error('connection_timeout'));
                }, CONNECTION_TIMEOUT_MS);

                const waitForSync = (msg: RoomMessage) => {
                    if (msg.type === 'sync_response' && msg.payload?.room) {
                        clearTimeout(timeout);
                        this.currentRoom = msg.payload.room;
                        this.startHeartbeat();
                        this.startSyncPoll(hostPeerId); // Start polling for updates
                        this.saveRoomState();
                        this.connectionCallback?.('connected');
                        this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
                        resolve(this.currentRoom);
                    }
                };

                conn.on('data', (data) => waitForSync(data as RoomMessage));
            });

            this.peer.on('error', (err) => {
                this.connectionCallback?.('error', err.message);
                reject(err);
            });
        });
    }

    /**
     * Leave current room
     */
    leaveRoom(): void {
        if (this.currentRoom && this.localParticipant) {
            // Notify others
            this.broadcast({
                type: 'leave',
                senderId: this.localParticipant.id,
                senderName: this.localParticipant.name,
                timestamp: Date.now(),
            });
        }

        this.clearRoomState();
        this.cleanup();
    }

    /**
     * Update local focus state and broadcast to room
     */
    updateFocusState(isFocusing: boolean, focusStartTime: number | null, tasksCompleted: number, unlockEndTime: number | null = null, currentTaskTitle: string | null = null): void {
        if (!this.localParticipant || !this.currentRoom) return;

        this.localParticipant.isFocusing = isFocusing;
        this.localParticipant.focusStartTime = focusStartTime;
        this.localParticipant.tasksCompleted = tasksCompleted;
        this.localParticipant.unlockEndTime = unlockEndTime;
        this.localParticipant.currentTaskTitle = currentTaskTitle;
        this.localParticipant.lastSeen = Date.now();

        // Update in room participants list
        const idx = this.currentRoom.participants.findIndex(p => p.id === this.localParticipant!.id);
        if (idx >= 0) {
            this.currentRoom.participants[idx] = { ...this.localParticipant };
        }

        // Broadcast update
        this.broadcast({
            type: 'focus_update',
            senderId: this.localParticipant.id,
            senderName: this.localParticipant.name,
            payload: {
                isFocusing,
                focusStartTime,
                tasksCompleted,
                unlockEndTime,
                currentTaskTitle,
            },
            timestamp: Date.now(),
        });

        this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
    }

    /**
     * Get current room
     */
    getRoom(): FocusRoom | null {
        return this.currentRoom;
    }

    /**
     * Get current participant
     */
    getLocalParticipant(): Participant | null {
        return this.localParticipant;
    }

    /**
     * Check if currently in a room
     */
    isInRoom(): boolean {
        return this.currentRoom !== null;
    }

    /**
     * Check if local participant is host
     */
    isRoomHost(): boolean {
        return this.isHost;
    }

    /**
     * Set callback for when a task is shared with local participant
     */
    onTaskReceived(callback: TaskReceivedCallback): void {
        this.taskReceivedCallback = callback;
    }

    /**
     * Set callback for when another participant breaches their session
     */
    onSessionBreached(callback: SessionBreachedCallback): void {
        this.sessionBreachedCallback = callback;
    }

    /**
     * Broadcast that local participant has breached their session
     */
    broadcastSessionBreached(): void {
        if (!this.currentRoom || !this.localParticipant) return;

        this.broadcast({
            type: 'session_breached',
            senderId: this.localParticipant.id,
            senderName: this.localParticipant.name,
            timestamp: Date.now(),
        });
    }

    /**
     * Set callback for when another participant finishes their session early
     */
    onSessionFinishedEarly(callback: SessionFinishedEarlyCallback): void {
        this.sessionFinishedEarlyCallback = callback;
    }

    /**
     * Broadcast that local participant has finished their session early
     */
    broadcastSessionFinishedEarly(): void {
        if (!this.currentRoom || !this.localParticipant) return;

        this.broadcast({
            type: 'session_finished_early',
            senderId: this.localParticipant.id,
            senderName: this.localParticipant.name,
            timestamp: Date.now(),
        });
    }

    /**
     * Share a task with a participant
     */
    shareTask(taskTitle: string, durationMinutes: number, assignToParticipantId: string): SharedTask | null {
        if (!this.currentRoom || !this.localParticipant) return null;

        const assignee = this.currentRoom.participants.find(p => p.id === assignToParticipantId);
        if (!assignee) return null;

        const sharedTask: SharedTask = {
            id: uuidv4(),
            title: taskTitle,
            durationMinutes,
            assignedTo: assignToParticipantId,
            assignedToName: assignee.name,
            sharedBy: this.localParticipant.id,
            sharedByName: this.localParticipant.name,
            status: 'pending',
            createdAt: Date.now(),
        };

        // Add to room
        this.currentRoom.sharedTasks.push(sharedTask);

        // Broadcast to all
        this.broadcast({
            type: 'share_task',
            senderId: this.localParticipant.id,
            senderName: this.localParticipant.name,
            payload: { task: sharedTask },
            timestamp: Date.now(),
        });

        this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
        return sharedTask;
    }

    /**
     * Respond to a shared task (accept or reject)
     */
    respondToTask(taskId: string, accept: boolean): void {
        if (!this.currentRoom || !this.localParticipant) return;

        const task = this.currentRoom.sharedTasks.find(t => t.id === taskId);
        if (!task || task.assignedTo !== this.localParticipant.id) return;

        task.status = accept ? 'accepted' : 'rejected';

        // Broadcast response
        this.broadcast({
            type: 'task_response',
            senderId: this.localParticipant.id,
            senderName: this.localParticipant.name,
            payload: { taskId, accepted: accept },
            timestamp: Date.now(),
        });

        this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
    }

    /**
     * Get shared tasks for local participant
     */
    getMySharedTasks(): SharedTask[] {
        if (!this.currentRoom || !this.localParticipant) return [];
        return this.currentRoom.sharedTasks.filter(
            t => t.assignedTo === this.localParticipant!.id && t.status === 'pending'
        );
    }

    /**
     * Get all shared tasks in the room
     */
    getAllSharedTasks(): SharedTask[] {
        return this.currentRoom?.sharedTasks || [];
    }

    /**
     * Remove a shared task (can be done by sharer or assignee)
     */
    removeSharedTask(taskId: string): boolean {
        if (!this.currentRoom || !this.localParticipant) return false;

        const taskIndex = this.currentRoom.sharedTasks.findIndex(t => t.id === taskId);
        if (taskIndex === -1) return false;

        const task = this.currentRoom.sharedTasks[taskIndex];

        // Only sharer or assignee can remove the task
        if (task.sharedBy !== this.localParticipant.id && task.assignedTo !== this.localParticipant.id) {
            return false;
        }

        // Remove from room
        this.currentRoom.sharedTasks.splice(taskIndex, 1);

        // Broadcast to all
        this.broadcast({
            type: 'remove_task',
            senderId: this.localParticipant.id,
            senderName: this.localParticipant.name,
            payload: { removedTaskId: taskId },
            timestamp: Date.now(),
        });

        this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
        return true;
    }

    /**
     * Kick a participant from the room (host only)
     */
    kickParticipant(participantId: string): boolean {
        if (!this.currentRoom || !this.localParticipant || !this.isHost) {
            return false;
        }

        // Can't kick yourself
        if (participantId === this.localParticipant.id) return false;

        // Find participant
        const participant = this.currentRoom.participants.find(p => p.id === participantId);
        if (!participant) return false;

        // Broadcast kick message to the kicked participant
        this.broadcast({
            type: 'kick',
            senderId: this.localParticipant.id,
            senderName: this.localParticipant.name,
            payload: { kickedParticipantId: participantId },
            timestamp: Date.now(),
        });

        // Remove participant from room
        this.currentRoom.participants = this.currentRoom.participants.filter(
            p => p.id !== participantId
        );

        // Remove their assigned tasks
        this.currentRoom.sharedTasks = this.currentRoom.sharedTasks.filter(
            task => task.assignedTo !== participantId
        );

        this.broadcastRoomSync();
        this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
        return true;
    }

    /**
     * Add a subtask to a shared task
     */
    addSubtaskToSharedTask(parentTaskId: string, subtaskTitle: string): SharedTask | null {
        if (!this.currentRoom || !this.localParticipant) return null;

        const parentTask = this.currentRoom.sharedTasks.find(t => t.id === parentTaskId);
        if (!parentTask) return null;

        // Only the assignee can add subtasks to their tasks
        if (parentTask.assignedTo !== this.localParticipant.id) {
            return null;
        }

        const subtask: SharedTask = {
            id: uuidv4(),
            title: subtaskTitle,
            durationMinutes: 0, // Subtasks don't have separate duration
            assignedTo: parentTask.assignedTo,
            assignedToName: parentTask.assignedToName,
            sharedBy: this.localParticipant.id,
            sharedByName: this.localParticipant.name,
            status: 'accepted', // Subtasks are auto-accepted
            createdAt: Date.now(),
            isSubtask: true,
            parentTaskId: parentTaskId,
        };

        // Add subtask to room
        this.currentRoom.sharedTasks.push(subtask);

        // Update parent task's subtasks array
        if (!parentTask.subtasks) {
            parentTask.subtasks = [];
        }
        parentTask.subtasks.push(subtask.id);

        // Broadcast to all
        this.broadcast({
            type: 'share_task',
            senderId: this.localParticipant.id,
            senderName: this.localParticipant.name,
            payload: { task: subtask },
            timestamp: Date.now(),
        });

        this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
        return subtask;
    }

    /**
     * Remove a subtask from a shared task
     */
    removeSubtaskFromSharedTask(subtaskId: string): boolean {
        if (!this.currentRoom || !this.localParticipant) return false;

        const subtask = this.currentRoom.sharedTasks.find(t => t.id === subtaskId && t.isSubtask);
        if (!subtask) return false;

        // Only the assignee can remove their subtasks
        if (subtask.assignedTo !== this.localParticipant.id) {
            return false;
        }

        // Remove subtask ID from parent task
        if (subtask.parentTaskId) {
            const parentTask = this.currentRoom.sharedTasks.find(t => t.id === subtask.parentTaskId);
            if (parentTask && parentTask.subtasks) {
                parentTask.subtasks = parentTask.subtasks.filter(id => id !== subtaskId);
            }
        }

        // Remove subtask from room
        const subtaskIndex = this.currentRoom.sharedTasks.findIndex(t => t.id === subtaskId);
        if (subtaskIndex !== -1) {
            this.currentRoom.sharedTasks.splice(subtaskIndex, 1);
        }

        // Broadcast to all
        this.broadcast({
            type: 'remove_task',
            senderId: this.localParticipant.id,
            senderName: this.localParticipant.name,
            payload: { removedTaskId: subtaskId },
            timestamp: Date.now(),
        });

        this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
        return true;
    }


    // ==================== PRIVATE METHODS ====================

    private setupHostListeners(): void {
        if (!this.peer) return;

        this.peer.on('connection', (conn) => {
            conn.on('open', () => {
                this.connections.set(conn.peer, conn);
            });

            conn.on('data', (data) => {
                this.handleMessage(data as RoomMessage, conn);
            });

            conn.on('close', () => {
                this.connections.delete(conn.peer);
                // Remove participant
                if (this.currentRoom) {
                    this.currentRoom.participants = this.currentRoom.participants.filter(
                        p => p.peerId !== conn.peer
                    );
                    this.broadcastRoomSync();
                    this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
                }
            });
        });
    }

    private handleMessage(msg: RoomMessage, conn: DataConnection): void {
        switch (msg.type) {
            case 'join':
                this.handleJoin(msg, conn);
                break;
            case 'leave':
                this.handleLeave(msg);
                break;
            case 'focus_update':
                this.handleFocusUpdate(msg);
                break;
            case 'sync_request':
                this.handleSyncRequest(conn);
                break;
            case 'sync_response':
                this.handleSyncResponse(msg);
                break;
            case 'heartbeat':
                this.handleHeartbeat(msg);
                break;
            case 'share_task':
                this.handleShareTask(msg);
                break;
            case 'task_response':
                this.handleTaskResponse(msg);
                break;
            case 'remove_task':
                this.handleRemoveTask(msg);
                break;
            case 'kick':
                this.handleKick(msg);
                break;
            case 'session_breached':
                this.handleSessionBreached(msg);
                break;
            case 'session_finished_early':
                this.handleSessionFinishedEarly(msg);
                break;
        }
    }

    private handleJoin(msg: RoomMessage, conn: DataConnection): void {
        if (!this.currentRoom || !this.isHost) return;

        const newParticipant: Participant = {
            id: msg.senderId,
            peerId: conn.peer,
            name: msg.senderName,
            isHost: false,
            isFocusing: false,
            focusStartTime: null,
            tasksCompleted: 0,
            lastSeen: Date.now(),
            unlockEndTime: null,
        };

        // Add to room if not already present
        if (!this.currentRoom.participants.find(p => p.id === msg.senderId)) {
            this.currentRoom.participants.push(newParticipant);
        }

        // Send sync to the new participant
        this.sendMessage(conn, {
            type: 'sync_response',
            senderId: this.localParticipant!.id,
            senderName: this.localParticipant!.name,
            payload: {
                room: this.currentRoom,
                participants: this.currentRoom.participants,
            },
            timestamp: Date.now(),
        });

        // Broadcast to all others
        this.broadcastRoomSync();
        this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
    }

    private handleLeave(msg: RoomMessage): void {
        if (!this.currentRoom) return;

        // Remove participant
        this.currentRoom.participants = this.currentRoom.participants.filter(
            p => p.id !== msg.senderId
        );

        // Remove tasks assigned TO the leaving participant
        // But keep tasks they SHARED to others
        this.currentRoom.sharedTasks = this.currentRoom.sharedTasks.filter(
            task => task.assignedTo !== msg.senderId
        );

        if (this.isHost) {
            this.broadcastRoomSync();
        }

        this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
    }

    private handleFocusUpdate(msg: RoomMessage): void {
        if (!this.currentRoom || !msg.payload) return;

        const participant = this.currentRoom.participants.find(p => p.id === msg.senderId);
        if (participant) {
            // Use 'in' operator to check if property exists, allowing null values to be set
            if ('isFocusing' in msg.payload) {
                participant.isFocusing = msg.payload.isFocusing!;
            }
            if ('focusStartTime' in msg.payload) {
                participant.focusStartTime = msg.payload.focusStartTime!;
            }
            if ('tasksCompleted' in msg.payload) {
                participant.tasksCompleted = msg.payload.tasksCompleted!;
            }
            if ('unlockEndTime' in msg.payload) {
                participant.unlockEndTime = msg.payload.unlockEndTime!;
            }
            if ('currentTaskTitle' in msg.payload) {
                participant.currentTaskTitle = msg.payload.currentTaskTitle!;
            }
            participant.lastSeen = Date.now();
        }

        // Host broadcasts sync to all
        if (this.isHost) {
            this.broadcastRoomSync();
        }

        this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
    }

    private handleSyncRequest(conn: DataConnection): void {
        if (!this.currentRoom || !this.isHost) return;

        this.sendMessage(conn, {
            type: 'sync_response',
            senderId: this.localParticipant!.id,
            senderName: this.localParticipant!.name,
            payload: {
                room: this.currentRoom,
                participants: this.currentRoom.participants,
            },
            timestamp: Date.now(),
        });
    }

    private handleSyncResponse(msg: RoomMessage): void {
        if (!msg.payload?.room) return;

        this.currentRoom = msg.payload.room;

        // Make sure we're in the participants list
        if (this.localParticipant) {
            const exists = this.currentRoom.participants.find(p => p.id === this.localParticipant!.id);
            if (!exists) {
                this.currentRoom.participants.push(this.localParticipant);
            }
        }

        this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
    }

    private handleKick(msg: RoomMessage): void {
        if (!this.localParticipant || !msg.payload?.kickedParticipantId) return;

        // Check if I'm the one being kicked
        if (msg.payload.kickedParticipantId === this.localParticipant.id) {
            // Clear room state (similar to leaving but without broadcasting)
            this.clearRoomState();
            this.cleanup();
            this.connectionCallback?.('disconnected');
            this.roomCallback?.(null, []);
        }
    }

    private handleHeartbeat(msg: RoomMessage): void {
        if (!this.currentRoom) return;

        const participant = this.currentRoom.participants.find(p => p.id === msg.senderId);
        if (participant) {
            participant.lastSeen = Date.now();
        }
    }

    private handleShareTask(msg: RoomMessage): void {
        if (!this.currentRoom || !msg.payload?.task) return;

        const task = msg.payload.task;

        // Add to room's shared tasks if not already present
        const exists = this.currentRoom.sharedTasks.find(t => t.id === task.id);
        if (!exists) {
            this.currentRoom.sharedTasks.push(task);

            // If this is a subtask, update the parent task's subtasks array
            if (task.isSubtask && task.parentTaskId) {
                const parentTask = this.currentRoom.sharedTasks.find(t => t.id === task.parentTaskId);
                if (parentTask) {
                    if (!parentTask.subtasks) {
                        parentTask.subtasks = [];
                    }
                    if (!parentTask.subtasks.includes(task.id)) {
                        parentTask.subtasks.push(task.id);
                    }
                }
            }
        }

        // If assigned to local participant, trigger callback
        if (task.assignedTo === this.localParticipant?.id) {
            this.taskReceivedCallback?.(task);
        }

        // Host broadcasts sync to all
        if (this.isHost) {
            this.broadcastRoomSync();
        }

        this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
    }

    private handleTaskResponse(msg: RoomMessage): void {
        if (!this.currentRoom || !msg.payload?.taskId) return;

        const task = this.currentRoom.sharedTasks.find(t => t.id === msg.payload!.taskId);
        if (task) {
            task.status = msg.payload.accepted ? 'accepted' : 'rejected';
        }

        // Host broadcasts sync to all
        if (this.isHost) {
            this.broadcastRoomSync();
        }

        this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
    }

    private handleRemoveTask(msg: RoomMessage): void {
        if (!this.currentRoom || !msg.payload?.removedTaskId) return;

        const removedTaskId = msg.payload.removedTaskId;
        const taskIndex = this.currentRoom.sharedTasks.findIndex(
            t => t.id === removedTaskId
        );

        if (taskIndex !== -1) {
            const removedTask = this.currentRoom.sharedTasks[taskIndex];

            // If this is a subtask, remove it from parent's subtasks array
            if (removedTask.isSubtask && removedTask.parentTaskId) {
                const parentTask = this.currentRoom.sharedTasks.find(t => t.id === removedTask.parentTaskId);
                if (parentTask && parentTask.subtasks) {
                    parentTask.subtasks = parentTask.subtasks.filter(id => id !== removedTaskId);
                }
            }

            this.currentRoom.sharedTasks.splice(taskIndex, 1);
        }

        // Host broadcasts sync to all
        if (this.isHost) {
            this.broadcastRoomSync();
        }

        this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
    }

    private handleSessionBreached(msg: RoomMessage): void {
        // Only notify if the sender is not the local participant
        if (msg.senderId !== this.localParticipant?.id) {
            this.sessionBreachedCallback?.(msg.senderName);
        }
    }

    private handleSessionFinishedEarly(msg: RoomMessage): void {
        // Only notify if the sender is not the local participant
        if (msg.senderId !== this.localParticipant?.id) {
            this.sessionFinishedEarlyCallback?.(msg.senderName);
        }
    }

    private sendMessage(conn: DataConnection, msg: RoomMessage): void {
        try {
            conn.send(msg);
        } catch (err) {
        }
    }

    private broadcast(msg: RoomMessage): void {
        this.connections.forEach((conn) => {
            this.sendMessage(conn, msg);
        });
    }

    private broadcastRoomSync(): void {
        if (!this.currentRoom || !this.localParticipant) return;

        this.broadcast({
            type: 'sync_response',
            senderId: this.localParticipant.id,
            senderName: this.localParticipant.name,
            payload: {
                room: this.currentRoom,
                participants: this.currentRoom.participants,
            },
            timestamp: Date.now(),
        });
    }

    private startHeartbeat(): void {
        if (this.heartbeatInterval) return;

        this.heartbeatInterval = window.setInterval(() => {
            if (!this.localParticipant) return;

            // Send heartbeat
            this.broadcast({
                type: 'heartbeat',
                senderId: this.localParticipant.id,
                senderName: this.localParticipant.name,
                timestamp: Date.now(),
            });

            // Clean up stale participants (host only)
            if (this.isHost && this.currentRoom) {
                const now = Date.now();
                const beforeCount = this.currentRoom.participants.length;

                this.currentRoom.participants = this.currentRoom.participants.filter(p => {
                    if (p.id === this.localParticipant?.id) return true;
                    return (now - p.lastSeen) < this.PARTICIPANT_TIMEOUT_MS;
                });

                if (this.currentRoom.participants.length !== beforeCount) {
                    this.broadcastRoomSync();
                    this.roomCallback?.(this.currentRoom, this.currentRoom.participants);
                }
                
                // Host broadcasts full room sync periodically to ensure all clients stay in sync
                this.broadcastRoomSync();
            }
        }, this.HEARTBEAT_INTERVAL_MS);
    }

    private startSyncPoll(hostPeerId: string): void {
        if (this.syncPollInterval || this.isHost) return; // Only non-hosts poll

        this.syncPollInterval = window.setInterval(() => {
            if (!this.currentRoom) return;

            // Request sync from host
            const hostConn = this.connections.get(hostPeerId);
            if (hostConn) {
                this.sendMessage(hostConn, {
                    type: 'sync_request',
                    senderId: this.localParticipant!.id,
                    senderName: this.localParticipant!.name,
                    timestamp: Date.now(),
                });
            }
        }, this.SYNC_POLL_INTERVAL_MS);
    }

    private cleanup(): void {
        this.cleanupConnections();
        
        this.currentRoom = null;
        this.localParticipant = null;
        this.isHost = false;

        this.roomCallback?.(null, []);
        this.connectionCallback?.('disconnected');
    }
    
    /**
     * Clean up connections and peer without clearing room state
     */
    private cleanupConnections(): void {
        if (this.heartbeatInterval) {
            clearInterval(this.heartbeatInterval);
            this.heartbeatInterval = null;
        }

        if (this.syncPollInterval) {
            clearInterval(this.syncPollInterval);
            this.syncPollInterval = null;
        }

        this.connections.forEach((conn) => {
            try {
                conn.close();
            } catch (e) {
                // Ignore
            }
        });
        this.connections.clear();

        if (this.peer) {
            try {
                this.peer.destroy();
            } catch (e) {
                // Ignore
            }
            this.peer = null;
        }
    }
    
    /**
     * Setup lifecycle listeners to handle app visibility changes and page show events
     */
    private setupLifecycleListeners(): void {
        // Handle visibility change (tab switch, app background/foreground)
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && this.hasStoredRoom() && !this.isInRoom()) {
                // App became visible and we have a stored room but aren't connected
                this.tryReconnect();
            }
        });
        
        // Handle page show (back/forward navigation, app resume from cache)
        window.addEventListener('pageshow', (event) => {
            // Check if page was loaded from cache (persisted)
            if (event.persisted && this.hasStoredRoom() && !this.isInRoom()) {
                this.tryReconnect();
            }
        });
        
        // Handle focus event (window regains focus)
        window.addEventListener('focus', () => {
            if (this.hasStoredRoom() && !this.isInRoom()) {
                this.tryReconnect();
            }
        });
        
        // Handle online event (internet connection restored)
        window.addEventListener('online', () => {
            if (this.hasStoredRoom() && !this.isInRoom()) {
                this.tryReconnect();
            }
        });
    }
}

// Export singleton instance
export const focusRoomService = new FocusRoomService();

