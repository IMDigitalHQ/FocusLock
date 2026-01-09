/**
 * IndexedDB Service for Focus Lock
 * Provides robust, offline-first data persistence with type safety
 */

import { Task, FocusSession, AppMode, WeeklyReviewNote } from '../types';
import { DB_VERSION as CURRENT_DB_VERSION } from './version';

const DB_NAME = 'focus-lock-db';
const DB_VERSION = CURRENT_DB_VERSION; // Synchronized with app version

// Store names
const STORES = {
  TASKS: 'tasks',
  SESSIONS: 'sessions',
  STATE: 'state',
  WEEKLY_REVIEWS: 'weekly_reviews',
} as const;

export interface AppStateRecord {
  id: 'current';
  mode: AppMode;
  currentSessionId: string | null;
  unlockEndTime: number | null;
  lastFocusDuration: number | null;
  lastUpdated: number;
  // Progressive Strictness
  focusIntegrityLevel: number;
  consecutiveSuccesses: number;
  cooldownEndTime: number | null;
  lastBreachTime: number | null;
}

class IndexedDBService {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<IDBDatabase> | null = null;

  /**
   * Initialize the database and create object stores
   */
  async init(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        const error = request.error;
        console.error('Failed to open IndexedDB:', error);

        // If version error, delete the database and retry
        if (error && error.name === 'VersionError') {
          console.warn('Version conflict detected. Deleting and recreating database...');
          const deleteRequest = indexedDB.deleteDatabase(DB_NAME);
          deleteRequest.onsuccess = () => {
            console.log('Database deleted. Retrying initialization...');
            // Reset promise and retry
            this.initPromise = null;
            this.init().then(resolve).catch(reject);
          };
          deleteRequest.onerror = () => {
            console.error('Failed to delete database:', deleteRequest.error);
            reject(deleteRequest.error);
          };
        } else {
          reject(error);
        }
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Tasks store
        if (!db.objectStoreNames.contains(STORES.TASKS)) {
          const taskStore = db.createObjectStore(STORES.TASKS, { keyPath: 'id' });
          taskStore.createIndex('createdAt', 'createdAt', { unique: false });
          taskStore.createIndex('completedAt', 'completedAt', { unique: false });
        }

        // Sessions store
        if (!db.objectStoreNames.contains(STORES.SESSIONS)) {
          const sessionStore = db.createObjectStore(STORES.SESSIONS, { keyPath: 'id' });
          sessionStore.createIndex('startTime', 'startTime', { unique: false });
          sessionStore.createIndex('endTime', 'endTime', { unique: false });
        }

        // App state store
        if (!db.objectStoreNames.contains(STORES.STATE)) {
          db.createObjectStore(STORES.STATE, { keyPath: 'id' });
        }

        // Weekly reviews store
        if (!db.objectStoreNames.contains(STORES.WEEKLY_REVIEWS)) {
          const reviewStore = db.createObjectStore(STORES.WEEKLY_REVIEWS, { keyPath: 'id' });
          reviewStore.createIndex('weekStart', 'weekStart', { unique: false });
          reviewStore.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };
    });

    return this.initPromise;
  }

  /**
   * Generic method to get all records from a store
   */
  private async getAll<T>(storeName: string): Promise<T[]> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result as T[]);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Generic method to get a single record by key
   */
  private async get<T>(storeName: string, key: string): Promise<T | undefined> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.get(key);

      request.onsuccess = () => resolve(request.result as T | undefined);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Generic method to add or update a record
   */
  private async put<T>(storeName: string, record: T): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.put(record);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Generic method to delete a record
   */
  private async delete(storeName: string, key: string): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.delete(key);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  // ==================== TASKS ====================

  async getAllTasks(): Promise<Task[]> {
    return this.getAll<Task>(STORES.TASKS);
  }

  async getTask(id: string): Promise<Task | undefined> {
    return this.get<Task>(STORES.TASKS, id);
  }

  async saveTask(task: Task): Promise<void> {
    return this.put(STORES.TASKS, task);
  }

  async deleteTask(id: string): Promise<void> {
    return this.delete(STORES.TASKS, id);
  }

  async saveTasks(tasks: Task[]): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORES.TASKS, 'readwrite');
      const store = transaction.objectStore(STORES.TASKS);

      tasks.forEach(task => store.put(task));

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  // ==================== SESSIONS ====================

  async getAllSessions(): Promise<FocusSession[]> {
    return this.getAll<FocusSession>(STORES.SESSIONS);
  }

  async getSession(id: string): Promise<FocusSession | undefined> {
    return this.get<FocusSession>(STORES.SESSIONS, id);
  }

  async saveSession(session: FocusSession): Promise<void> {
    return this.put(STORES.SESSIONS, session);
  }

  async saveSessions(sessions: FocusSession[]): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORES.SESSIONS, 'readwrite');
      const store = transaction.objectStore(STORES.SESSIONS);

      sessions.forEach(session => store.put(session));

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  /**
   * Get sessions within a date range (for statistics)
   */
  async getSessionsInRange(startTime: number, endTime: number): Promise<FocusSession[]> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORES.SESSIONS, 'readonly');
      const store = transaction.objectStore(STORES.SESSIONS);
      const index = store.index('startTime');
      const range = IDBKeyRange.bound(startTime, endTime);
      const request = index.getAll(range);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  // ==================== APP STATE ====================

  async getAppState(): Promise<AppStateRecord | undefined> {
    return this.get<AppStateRecord>(STORES.STATE, 'current');
  }

  async saveAppState(state: Partial<AppStateRecord>): Promise<void> {
    const existing = await this.getAppState();
    const updated: AppStateRecord = {
      id: 'current',
      mode: state.mode ?? existing?.mode ?? AppMode.IDLE,
      currentSessionId: state.currentSessionId ?? existing?.currentSessionId ?? null,
      unlockEndTime: state.unlockEndTime ?? existing?.unlockEndTime ?? null,
      lastFocusDuration: state.lastFocusDuration ?? existing?.lastFocusDuration ?? null,
      focusIntegrityLevel: state.focusIntegrityLevel ?? existing?.focusIntegrityLevel ?? 0,
      consecutiveSuccesses: state.consecutiveSuccesses ?? existing?.consecutiveSuccesses ?? 0,
      cooldownEndTime: state.cooldownEndTime ?? existing?.cooldownEndTime ?? null,
      lastBreachTime: state.lastBreachTime ?? existing?.lastBreachTime ?? null,
      lastUpdated: Date.now(),
    };
    return this.put(STORES.STATE, updated);
  }

  // ==================== WEEKLY REVIEWS ====================

  async getAllWeeklyReviews(): Promise<WeeklyReviewNote[]> {
    return this.getAll<WeeklyReviewNote>(STORES.WEEKLY_REVIEWS);
  }

  async getWeeklyReview(id: string): Promise<WeeklyReviewNote | undefined> {
    return this.get<WeeklyReviewNote>(STORES.WEEKLY_REVIEWS, id);
  }

  async saveWeeklyReview(review: WeeklyReviewNote): Promise<void> {
    return this.put(STORES.WEEKLY_REVIEWS, review);
  }

  async deleteWeeklyReview(id: string): Promise<void> {
    return this.delete(STORES.WEEKLY_REVIEWS, id);
  }

  /**
   * Get weekly reviews for a specific week
   */
  async getWeeklyReviewByWeekStart(weekStart: number): Promise<WeeklyReviewNote | undefined> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORES.WEEKLY_REVIEWS, 'readonly');
      const store = transaction.objectStore(STORES.WEEKLY_REVIEWS);
      const index = store.index('weekStart');
      const request = index.get(weekStart);

      request.onsuccess = () => resolve(request.result as WeeklyReviewNote | undefined);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Clear all data (for debugging/reset)
   */
  async clearAll(): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(
        [STORES.TASKS, STORES.SESSIONS, STORES.STATE, STORES.WEEKLY_REVIEWS],
        'readwrite'
      );

      transaction.objectStore(STORES.TASKS).clear();
      transaction.objectStore(STORES.SESSIONS).clear();
      transaction.objectStore(STORES.STATE).clear();
      transaction.objectStore(STORES.WEEKLY_REVIEWS).clear();

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }
}

// Export singleton instance
export const db = new IndexedDBService();
