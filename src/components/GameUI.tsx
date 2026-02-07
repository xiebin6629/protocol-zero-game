/**
 * GameUI - Overlay UI components for the game
 * Displays game controls, status, and information
 */

import { useCallback } from 'react';
import { useGameStore, useIsGameRunning, useIsGamePaused, useSelectedNodeId } from '../state';
import { GamePersistence, Faction } from '../domain';

/**
 * GameUI Component
 * Renders the 2D overlay UI for game controls and status
 */
export function GameUI() {
    const isRunning = useIsGameRunning();
    const isPaused = useIsGamePaused();
    const selectedNodeId = useSelectedNodeId();
    const nodeUnitCounts = useGameStore((state) => state.nodeUnitCounts);
    const nodes = useGameStore((state) => state.nodes);

    const setGameStatus = useGameStore((state) => state.setGameStatus);
    const gameStatus = useGameStore((state) => state.gameStatus);

    const startGame = useGameStore((state) => state.startGame);
    const pauseGame = useGameStore((state) => state.pauseGame);
    const resumeGame = useGameStore((state) => state.resumeGame);
    const initializeConquestMode = useGameStore((state) => state.initializeConquestMode);
    const saveGame = useGameStore((state) => state.saveGame);
    const loadGame = useGameStore((state) => state.loadGame);
    const dispatchPercent = useGameStore((state) => state.dispatchPercent);
    const setDispatchPercent = useGameStore((state) => state.setDispatchPercent);

    const handleStartPause = useCallback(() => {
        if (!isRunning) {
            startGame();
            setGameStatus('playing');
        } else if (isPaused) {
            resumeGame();
            setGameStatus('playing');
        } else {
            pauseGame();
            setGameStatus('paused');
        }
    }, [isRunning, isPaused, startGame, pauseGame, resumeGame, setGameStatus]);

    const handleNewGame = useCallback(() => {
        initializeConquestMode();
        setGameStatus('playing');
    }, [initializeConquestMode, setGameStatus]);

    const handleSave = useCallback(() => {
        saveGame();
    }, [saveGame]);

    const handleLoad = useCallback(() => {
        loadGame();
    }, [loadGame]);

    // Calculate total units by faction
    const unitsByFaction = { player: 0, enemy: 0, neutral: 0 };
    const sectorsByFaction = { player: 0, enemy: 0, neutral: 0 };

    nodes.forEach((node) => {
        const units = nodeUnitCounts.get(node.id) || 0;
        unitsByFaction[node.faction as keyof typeof unitsByFaction] += units;
        sectorsByFaction[node.faction as keyof typeof sectorsByFaction] += 1;
    });

    // Check for win/lose condition
    const hasWon = sectorsByFaction.enemy === 0 && nodes.size > 0;
    const hasLost = sectorsByFaction.player === 0 && nodes.size > 0;

    // Calculate Threat Index (0-100) based on enemy strength relative to total
    const totalUnits = unitsByFaction.player + unitsByFaction.enemy + unitsByFaction.neutral || 1;
    const threatIndex = Math.min(100, Math.round((unitsByFaction.enemy / totalUnits) * 100 + (sectorsByFaction.enemy / nodes.size) * 50));

    // Handle Game Over State
    if (isRunning && !isPaused) {
        if (hasWon && gameStatus !== 'victory') {
            setTimeout(() => setGameStatus('victory'), 1000);
        } else if (hasLost && gameStatus !== 'defeat') {
            setTimeout(() => setGameStatus('defeat'), 1000);
        }
    }

    const hasSavedGame = GamePersistence.hasSave();

    // If game is over, don't render UI (App will render ResultScreen)
    if (gameStatus === 'victory' || gameStatus === 'defeat') return null;

    return (
        <div style={styles.container}>
            {/* Header / Top Bar */}
            <div style={styles.topBar}>
                <div style={styles.header}>
                    <h1 style={styles.title}>PROTOCOL_ZERO</h1>
                    <div style={styles.subtitle}>Conquest Mode // {isRunning ? 'ACTIVE' : 'STANDBY'}</div>
                </div>

                {/* Node Counter */}
                <div style={styles.nodeCounter}>
                    <div style={{ color: '#00ff88' }}>PLYR: {sectorsByFaction.player}</div>
                    <div style={{ color: '#ff4444' }}>HOST: {sectorsByFaction.enemy}</div>
                    <div style={{ color: '#888' }}>NEUT: {sectorsByFaction.neutral}</div>
                </div>
            </div>

            {/* Threat Index (Corner) */}
            <div style={styles.threatContainer}>
                <div style={styles.threatLabel}>THREAT INDEX</div>
                <div style={styles.threatBarBg}>
                    <div style={{
                        ...styles.threatBarFill,
                        width: `${threatIndex}%`,
                        backgroundColor: threatIndex > 60 ? '#ff4444' : threatIndex > 30 ? '#ffaa00' : '#00ff88'
                    }} />
                </div>
                <div style={styles.threatValue}>{threatIndex}%</div>
            </div>

            {/* Dispatch Percentage Control */}
            <div style={styles.dispatchControl}>
                <div style={styles.dispatchLabel}>DISPATCH RATIO</div>
                <div style={styles.dispatchButtons}>
                    {[0.3, 0.5, 0.7, 0.9].map((p) => (
                        <button
                            key={p}
                            style={{
                                ...styles.percentButton,
                                backgroundColor: dispatchPercent === p ? '#00ff88' : 'rgba(0,0,0,0.5)',
                                color: dispatchPercent === p ? '#000' : '#fff',
                                borderColor: dispatchPercent === p ? '#00ff88' : '#555'
                            }}
                            onClick={() => setDispatchPercent(p)}
                        >
                            {p * 100}%
                        </button>
                    ))}
                </div>
            </div>

            {/* Controls */}
            <div style={styles.controls}>
                {nodes.size === 0 ? (
                    <>
                        <button style={styles.button} onClick={handleNewGame}>
                            ▶ RANDOM MATCH
                        </button>
                        {hasSavedGame && (
                            <button style={styles.buttonSecondary} onClick={handleLoad}>
                                📂 LOAD DATA
                            </button>
                        )}
                    </>
                ) : (
                    <>
                        <button style={styles.button} onClick={handleStartPause}>
                            {!isRunning ? '▶ EXECUTE' : isPaused ? '▶ RESUME' : '⏸ HALT'}
                        </button>
                        <button style={styles.buttonSecondary} onClick={handleSave}>
                            💾 ARCHIVE
                        </button>
                        <button style={styles.buttonSecondary} onClick={handleNewGame}>
                            ↻ NEW MAP
                        </button>
                    </>
                )}
            </div>

            {/* Selected node info */}
            {selectedNodeId && (
                <div style={styles.selectedPanel}>
                    <h3 style={styles.statsTitle}>SECTOR ANALYSIS</h3>
                    <div style={styles.selectedInfo}>
                        <div>ID: {selectedNodeId.split('_').slice(-1)[0]}</div>
                        <div>UNITS: {nodeUnitCounts.get(selectedNodeId) || 0}</div>
                        <div style={styles.hint}>
                            {nodes.get(selectedNodeId)?.faction === Faction.PLAYER
                                ? 'STATUS: UNDER CONTROL'
                                : 'STATUS: HOSTILE'}
                        </div>
                    </div>
                </div>
            )}

            {/* Instructions */}
            <div style={styles.instructions}>
                <div>[LMB] DRAG :: ATTACK (50%)</div>
                <div>[SHIFT+LMB] DRAG :: STREAM LINK</div>
                <div>[SCROLL] :: ZOOM</div>
            </div>
        </div>
    );
}

// Inline styles for the UI
const styles: { [key: string]: React.CSSProperties } = {
    container: {
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        padding: '20px',
        color: '#e0e0e0',
        fontFamily: '"JetBrains Mono", "Fira Code", monospace',
        pointerEvents: 'none',
        userSelect: 'none',
        boxSizing: 'border-box',
    },
    topBar: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        width: '100%',
    },
    header: {
        marginBottom: '20px',
    },
    title: {
        margin: 0,
        fontSize: '24px',
        fontWeight: 'bold',
        textShadow: '0 0 10px rgba(0, 255, 136, 0.5)',
        color: '#00ff88',
        letterSpacing: '2px',
    },
    subtitle: {
        fontSize: '12px',
        color: '#888',
        marginTop: '4px',
        letterSpacing: '1px',
    },
    nodeCounter: {
        display: 'flex',
        gap: '20px',
        fontSize: '14px',
        background: 'rgba(0, 0, 0, 0.7)',
        padding: '10px 20px',
        borderRadius: '4px',
        border: '1px solid #333',
        fontWeight: 'bold',
    },
    threatContainer: {
        position: 'absolute',
        top: '100px',
        right: '20px',
        width: '200px',
        background: 'rgba(0, 0, 0, 0.7)',
        padding: '15px',
        border: '1px solid #333',
        borderRadius: '4px',
    },
    threatLabel: {
        fontSize: '12px',
        color: '#888',
        marginBottom: '5px',
    },
    threatBarBg: {
        width: '100%',
        height: '6px',
        background: '#333',
        marginBottom: '5px',
    },
    threatBarFill: {
        height: '100%',
        transition: 'width 0.5s ease',
    },
    threatValue: {
        textAlign: 'right',
        fontSize: '12px',
        color: '#fff',
    },
    protocolContainer: {
        position: 'absolute',
        bottom: '100px',
        right: '20px',
        width: '200px',
        textAlign: 'right',
    },
    protocolLabel: {
        fontSize: '12px',
        color: '#888',
        marginBottom: '5px',
    },
    protocolValue: {
        fontSize: '24px',
        color: '#00ccff',
        textShadow: '0 0 10px rgba(0, 204, 255, 0.5)',
        marginBottom: '5px',
    },
    protocolDesc: {
        fontSize: '10px',
        color: '#aaa',
    },
    controls: {
        position: 'absolute',
        bottom: '20px',
        right: '20px',
        display: 'flex',
        gap: '10px',
        pointerEvents: 'auto',
    },
    button: {
        padding: '10px 20px',
        fontSize: '14px',
        fontFamily: 'inherit',
        fontWeight: 'bold',
        border: 'none',
        borderRadius: '2px',
        background: '#00ff88',
        color: '#000',
        cursor: 'pointer',
        boxShadow: '0 0 10px rgba(0, 255, 136, 0.3)',
        textTransform: 'uppercase',
    },
    buttonSecondary: {
        padding: '10px 20px',
        fontSize: '14px',
        fontFamily: 'inherit',
        fontWeight: 'bold',
        border: '1px solid #555',
        borderRadius: '2px',
        background: 'rgba(0, 0, 0, 0.5)',
        color: '#fff',
        cursor: 'pointer',
        textTransform: 'uppercase',
    },
    selectedPanel: {
        position: 'absolute',
        top: '100px',
        left: '20px',
        background: 'rgba(0, 0, 0, 0.7)',
        backdropFilter: 'blur(5px)',
        padding: '15px',
        borderRadius: '4px',
        border: '1px solid #00ff88',
        maxWidth: '280px',
    },
    statsTitle: {
        margin: '0 0 10px 0',
        fontSize: '12px',
        color: '#00ff88',
        textTransform: 'uppercase',
        letterSpacing: '1px',
    },
    selectedInfo: {
        fontSize: '14px',
        fontFamily: 'monospace',
    },
    hint: {
        fontSize: '11px',
        color: '#888',
        marginTop: '8px',
    },
    instructions: {
        position: 'absolute',
        bottom: '20px',
        left: '20px',
        background: 'rgba(0, 0, 0, 0.7)',
        padding: '15px',
        borderRadius: '4px',
        fontSize: '11px',
        color: '#888',
        lineHeight: '1.8',
        borderLeft: '2px solid #00ff88',
    },
    dispatchControl: {
        position: 'absolute',
        bottom: '80px',
        right: '20px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        pointerEvents: 'auto',
    },
    dispatchLabel: {
        fontSize: '10px',
        color: '#888',
        marginBottom: '8px',
        letterSpacing: '1px',
    },
    dispatchButtons: {
        display: 'flex',
        gap: '5px',
    },
    percentButton: {
        padding: '5px 10px',
        fontSize: '12px',
        fontFamily: 'inherit',
        border: '1px solid',
        borderRadius: '2px',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        minWidth: '50px',
    },
};
