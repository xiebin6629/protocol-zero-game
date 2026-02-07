/**
 * MetricsLogger - Lightweight logging for game statistics
 * Tracks win/loss rates and protocol effectiveness
 */

interface GameMetrics {
    gamesPlayed: number;
    gamesWon: number;
    gamesLost: number;
    totalPlayTime: number; // in seconds
    protocolStats: Record<string, ProtocolStats>;
    sessionStart: number;
}

interface ProtocolStats {
    timesUsed: number;
    battlesWon: number;
    battlesLost: number;
    nodesCapturered: number;
    nodesLost: number;
}

const STORAGE_KEY = 'protocol_zero_metrics';

const DEFAULT_METRICS: GameMetrics = {
    gamesPlayed: 0,
    gamesWon: 0,
    gamesLost: 0,
    totalPlayTime: 0,
    protocolStats: {
        none: { timesUsed: 0, battlesWon: 0, battlesLost: 0, nodesCapturered: 0, nodesLost: 0 },
        accelerator: { timesUsed: 0, battlesWon: 0, battlesLost: 0, nodesCapturered: 0, nodesLost: 0 },
        shield: { timesUsed: 0, battlesWon: 0, battlesLost: 0, nodesCapturered: 0, nodesLost: 0 },
        amplifier: { timesUsed: 0, battlesWon: 0, battlesLost: 0, nodesCapturered: 0, nodesLost: 0 },
    },
    sessionStart: Date.now(),
};

/**
 * MetricsLogger - Singleton for tracking game metrics
 */
export class MetricsLogger {
    private static instance: MetricsLogger;
    private metrics: GameMetrics;
    private sessionStart: number;

    private constructor() {
        this.metrics = this.load();
        this.sessionStart = Date.now();
    }

    static getInstance(): MetricsLogger {
        if (!MetricsLogger.instance) {
            MetricsLogger.instance = new MetricsLogger();
        }
        return MetricsLogger.instance;
    }

    /**
     * Load metrics from localStorage
     */
    private load(): GameMetrics {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                return { ...DEFAULT_METRICS, ...parsed };
            }
        } catch (err) {
            console.log('[MetricsLogger] Could not load metrics, using defaults');
        }
        return { ...DEFAULT_METRICS };
    }

    /**
     * Save metrics to localStorage
     */
    private save(): void {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.metrics));
        } catch (err) {
            console.log('[MetricsLogger] Could not save metrics');
        }
    }

    /**
     * Record game start
     */
    recordGameStart(): void {
        this.metrics.gamesPlayed++;
        this.sessionStart = Date.now();
        this.save();
        console.log('[MetricsLogger] Game started. Total games:', this.metrics.gamesPlayed);
    }

    /**
     * Record game end
     */
    recordGameEnd(won: boolean): void {
        if (won) {
            this.metrics.gamesWon++;
        } else {
            this.metrics.gamesLost++;
        }

        // Update play time
        const sessionTime = (Date.now() - this.sessionStart) / 1000;
        this.metrics.totalPlayTime += sessionTime;

        this.save();

        const winRate = this.metrics.gamesPlayed > 0
            ? ((this.metrics.gamesWon / this.metrics.gamesPlayed) * 100).toFixed(1)
            : '0';

        console.log(`[MetricsLogger] Game ended. Win rate: ${winRate}%`);
    }

    /**
     * Record protocol usage
     */
    recordProtocolUsed(protocol: string): void {
        if (this.metrics.protocolStats[protocol]) {
            this.metrics.protocolStats[protocol].timesUsed++;
            this.save();
        }
    }

    /**
     * Record battle outcome
     */
    recordBattle(protocol: string, won: boolean): void {
        if (this.metrics.protocolStats[protocol]) {
            if (won) {
                this.metrics.protocolStats[protocol].battlesWon++;
            } else {
                this.metrics.protocolStats[protocol].battlesLost++;
            }
            this.save();
        }
    }

    /**
     * Record node capture
     */
    recordNodeCapture(protocol: string, captured: boolean): void {
        if (this.metrics.protocolStats[protocol]) {
            if (captured) {
                this.metrics.protocolStats[protocol].nodesCapturered++;
            } else {
                this.metrics.protocolStats[protocol].nodesLost++;
            }
            this.save();
        }
    }

    /**
     * Get summary report
     */
    getSummary(): string {
        const { gamesPlayed, gamesWon, gamesLost, totalPlayTime, protocolStats } = this.metrics;

        const winRate = gamesPlayed > 0
            ? ((gamesWon / gamesPlayed) * 100).toFixed(1)
            : '0';

        const playTimeHours = (totalPlayTime / 3600).toFixed(1);

        let report = `
=== Protocol Zero Metrics ===
Games Played: ${gamesPlayed}
Won: ${gamesWon} | Lost: ${gamesLost}
Win Rate: ${winRate}%
Total Play Time: ${playTimeHours} hours

=== Protocol Effectiveness ===
`;

        Object.entries(protocolStats).forEach(([name, stats]) => {
            const battleWinRate = (stats.battlesWon + stats.battlesLost) > 0
                ? ((stats.battlesWon / (stats.battlesWon + stats.battlesLost)) * 100).toFixed(1)
                : 'N/A';

            report += `
${name.toUpperCase()}:
  Times Used: ${stats.timesUsed}
  Battle Win Rate: ${battleWinRate}%
  Nodes Captured: ${stats.nodesCapturered}
  Nodes Lost: ${stats.nodesLost}
`;
        });

        return report;
    }

    /**
     * Reset all metrics
     */
    reset(): void {
        this.metrics = { ...DEFAULT_METRICS };
        this.save();
        console.log('[MetricsLogger] Metrics reset');
    }

    /**
     * Export metrics as JSON
     */
    export(): string {
        return JSON.stringify(this.metrics, null, 2);
    }
}

// Export singleton getter
export const getMetricsLogger = () => MetricsLogger.getInstance();
