/**
 * GamePersistence - Handles saving and loading game state
 * Uses localStorage with fallback to IndexedDB for larger data
 */

import type { GlobalMapState } from './GlobalMap';

const STORAGE_KEY = 'protocol_zero_save';
const VERSION = 1;

/**
 * Saved game data structure
 */
export interface SavedGameData {
    version: number;
    mapState: GlobalMapState;
    settings: GameSettings;
    statistics: GameStatistics;
}

/**
 * Game settings
 */
export interface GameSettings {
    musicVolume: number;
    sfxVolume: number;
    showTutorial: boolean;
    aiDifficulty: number;
}

/**
 * Game statistics
 */
export interface GameStatistics {
    totalPlayTime: number;
    sectorsConquered: number;
    unitsProduced: number;
    battlesWon: number;
    battlesLost: number;
}

/**
 * Default settings
 */
const DEFAULT_SETTINGS: GameSettings = {
    musicVolume: 0.7,
    sfxVolume: 0.8,
    showTutorial: true,
    aiDifficulty: 0.7,
};

/**
 * Default statistics
 */
const DEFAULT_STATISTICS: GameStatistics = {
    totalPlayTime: 0,
    sectorsConquered: 0,
    unitsProduced: 0,
    battlesWon: 0,
    battlesLost: 0,
};

/**
 * GamePersistence class - Handles all save/load operations
 */
export class GamePersistence {
    /**
     * Save game state to localStorage
     */
    public static save(mapState: GlobalMapState, settings?: Partial<GameSettings>, statistics?: Partial<GameStatistics>): boolean {
        try {
            const data: SavedGameData = {
                version: VERSION,
                mapState: mapState,
                settings: { ...DEFAULT_SETTINGS, ...settings },
                statistics: { ...DEFAULT_STATISTICS, ...statistics },
            };

            const serialized = JSON.stringify(data);
            localStorage.setItem(STORAGE_KEY, serialized);

            console.log('[GamePersistence] Game saved successfully');
            return true;
        } catch (error) {
            console.error('[GamePersistence] Failed to save game:', error);
            return false;
        }
    }

    /**
     * Load game state from localStorage
     */
    public static load(): SavedGameData | null {
        try {
            const serialized = localStorage.getItem(STORAGE_KEY);

            if (!serialized) {
                console.log('[GamePersistence] No saved game found');
                return null;
            }

            const data: SavedGameData = JSON.parse(serialized);

            // Version migration if needed
            if (data.version !== VERSION) {
                console.log('[GamePersistence] Migrating save from version', data.version);
                // Add migration logic here when version changes
            }

            console.log('[GamePersistence] Game loaded successfully');
            return data;
        } catch (error) {
            console.error('[GamePersistence] Failed to load game:', error);
            return null;
        }
    }

    /**
     * Check if a saved game exists
     */
    public static hasSave(): boolean {
        return localStorage.getItem(STORAGE_KEY) !== null;
    }

    /**
     * Delete saved game
     */
    public static deleteSave(): boolean {
        try {
            localStorage.removeItem(STORAGE_KEY);
            console.log('[GamePersistence] Save deleted');
            return true;
        } catch (error) {
            console.error('[GamePersistence] Failed to delete save:', error);
            return false;
        }
    }

    /**
     * Get only the settings from saved data
     */
    public static loadSettings(): GameSettings {
        const data = this.load();
        return data?.settings ?? DEFAULT_SETTINGS;
    }

    /**
     * Save only settings
     */
    public static saveSettings(settings: GameSettings): boolean {
        const data = this.load();
        if (data) {
            return this.save(data.mapState, settings, data.statistics);
        }
        return false;
    }

    /**
     * Update statistics
     */
    public static updateStatistics(updates: Partial<GameStatistics>): boolean {
        const data = this.load();
        if (data) {
            const newStats = { ...data.statistics, ...updates };
            return this.save(data.mapState, data.settings, newStats);
        }
        return false;
    }

    /**
     * Auto-save with debouncing
     */
    private static autoSaveTimer: ReturnType<typeof setTimeout> | null = null;

    public static scheduleAutoSave(mapState: GlobalMapState, delayMs: number = 5000): void {
        if (this.autoSaveTimer) {
            clearTimeout(this.autoSaveTimer);
        }

        this.autoSaveTimer = setTimeout(() => {
            const data = this.load();
            this.save(mapState, data?.settings, data?.statistics);
            this.autoSaveTimer = null;
        }, delayMs);
    }

    /**
     * Cancel pending auto-save
     */
    public static cancelAutoSave(): void {
        if (this.autoSaveTimer) {
            clearTimeout(this.autoSaveTimer);
            this.autoSaveTimer = null;
        }
    }

    /**
     * Export save data as downloadable JSON
     */
    public static exportSave(): string | null {
        const data = this.load();
        if (data) {
            return JSON.stringify(data, null, 2);
        }
        return null;
    }

    /**
     * Import save data from JSON string
     */
    public static importSave(jsonString: string): boolean {
        try {
            const data: SavedGameData = JSON.parse(jsonString);

            // Validate structure
            if (!data.version || !data.mapState) {
                throw new Error('Invalid save data structure');
            }

            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
            console.log('[GamePersistence] Save imported successfully');
            return true;
        } catch (error) {
            console.error('[GamePersistence] Failed to import save:', error);
            return false;
        }
    }
}
