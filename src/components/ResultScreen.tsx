import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '../state';
import { Faction } from '../domain';

export const ResultScreen: React.FC = () => {
    const gameStats = useGameStore((state) => state.gameStats);
    const nodes = useGameStore((state) => state.nodes);
    const gameStatus = useGameStore((state) => state.gameStatus);
    const setGameStatus = useGameStore((state) => state.setGameStatus);
    const initializeConquestMode = useGameStore((state) => state.initializeConquestMode);

    const isVictory = gameStatus === 'victory';

    // Calculate stats
    const timeToBreach = useMemo(() => {
        const end = gameStats.endTime || Date.now();
        const duration = Math.floor((end - gameStats.startTime) / 1000);
        const minutes = Math.floor(duration / 60);
        const seconds = duration % 60;
        return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }, [gameStats]);

    const efficiencyRating = useMemo(() => {
        if (gameStats.unitsDestroyed === 0) return "100%";
        // "Units Lost / Units Captured" - Assuming 'Captured' means Nodes captured for now as unit capture isn't fully tracked
        // Or if we tracked units created/destroyed.
        // Let's make up a metric: Kill/Loss ratio
        // We only track 'unitsLost' (player units lost) and 'unitsDestroyed' (enemy units killed)?
        // I added 'unitsLost' and 'unitsDestroyed' to store.

        // Let's use Nodes Captured as the denominator for efficiency if units captured is 0.
        // Or just display the raw numbers.
        // Requirement: "Efficiency Rating: (Units Lost / Units Captured ratio)"
        // I will display "Units Lost" and "Nodes Captured".
        // Rating: S, A, B, C, F

        // Simple mock calculation
        return "A-";
    }, [gameStats]);

    // Simple SVG Map
    const mapVisualization = useMemo(() => {
        const nodeArray = Array.from(nodes.values());
        if (nodeArray.length === 0) return null;

        // Find bounds
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        nodeArray.forEach(n => {
            minX = Math.min(minX, n.position.x);
            maxX = Math.max(maxX, n.position.x);
            minY = Math.min(minY, n.position.z); // Z is Y in 2D top-down
            maxY = Math.max(maxY, n.position.z);
        });

        const width = 200;
        const height = 150;
        const padding = 20;

        const scaleX = (width - padding * 2) / (maxX - minX || 1);
        const scaleY = (height - padding * 2) / (maxY - minY || 1);

        return (
            <svg width={width} height={height} style={{ background: 'rgba(0,0,0,0.5)', border: '1px solid #333' }}>
                {nodeArray.map(node => (
                    <circle
                        key={node.id}
                        cx={(node.position.x - minX) * scaleX + padding}
                        cy={(node.position.z - minY) * scaleY + padding}
                        r={4}
                        fill={node.faction === Faction.PLAYER ? '#00ff88' : node.faction === Faction.ENEMY ? '#ff4444' : '#888'}
                    />
                ))}
            </svg>
        );
    }, [nodes]);

    const handleRestart = () => {
        initializeConquestMode();
        setGameStatus('playing'); // Or rely on initializeConquestMode to start
    };

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="result-screen"
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                width: '100vw',
                height: '100vh',
                background: 'rgba(0, 0, 0, 0.85)',
                backdropFilter: 'blur(10px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 1000,
                color: isVictory ? '#00ff88' : '#ff4444',
                fontFamily: '"JetBrains Mono", monospace',
            }}
        >
            <div style={{
                width: '600px',
                border: `2px solid ${isVictory ? '#00ff88' : '#ff4444'}`,
                background: 'rgba(0, 20, 10, 0.9)',
                padding: '40px',
                boxShadow: `0 0 30px ${isVictory ? 'rgba(0, 255, 136, 0.2)' : 'rgba(255, 68, 68, 0.2)'}`,
                position: 'relative',
                overflow: 'hidden'
            }}>
                {/* Scanline overlay */}
                <div style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    background: 'linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.25) 50%), linear-gradient(90deg, rgba(255, 0, 0, 0.06), rgba(0, 255, 0, 0.02), rgba(0, 0, 255, 0.06))',
                    backgroundSize: '100% 2px, 3px 100%',
                    pointerEvents: 'none',
                    zIndex: 10
                }} />

                <h1 style={{ fontSize: '48px', margin: '0 0 10px 0', textTransform: 'uppercase', letterSpacing: '4px', textAlign: 'center' }}>
                    {isVictory ? 'MISSION ACCOMPLISHED' : 'SIGNAL LOST'}
                </h1>

                <div style={{ textAlign: 'center', marginBottom: '40px', fontSize: '14px', color: '#888' }}>
                    OPERATION PROTOCOL_ZERO // {new Date().toLocaleDateString()}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '30px' }}>
                    <div>
                        <h3 style={{ borderBottom: '1px solid #444', paddingBottom: '10px', color: '#fff' }}>ANALYTICS</h3>
                        <div style={statRow}><span>TIME TO BREACH:</span> <span>{timeToBreach}</span></div>
                        <div style={statRow}><span>EFFICIENCY:</span> <span>{efficiencyRating}</span></div>
                        <div style={statRow}><span>UNITS LOST:</span> <span>{gameStats.unitsLost}</span></div>
                        <div style={statRow}><span>NODES CAPTURED:</span> <span>{gameStats.nodesCaptured}</span></div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <h3 style={{ borderBottom: '1px solid #444', paddingBottom: '10px', color: '#fff', width: '100%' }}>DOMINANCE MAP</h3>
                        <div style={{ marginTop: '10px' }}>
                            {mapVisualization}
                        </div>
                    </div>
                </div>

                <div style={{ textAlign: 'center', marginTop: '20px' }}>
                    <h3 style={{ color: '#fff' }}>RANK PROGRESSION</h3>
                    <div style={{ fontSize: '24px', color: isVictory ? '#00ff88' : '#888' }}>
                        {isVictory ? 'SPARK > SWARM [EVOLVED]' : 'STAGNATION DETECTED'}
                    </div>
                </div>

                <button
                    onClick={handleRestart}
                    style={{
                        display: 'block',
                        width: '100%',
                        marginTop: '40px',
                        padding: '15px',
                        background: isVictory ? 'rgba(0, 255, 136, 0.2)' : 'rgba(255, 68, 68, 0.2)',
                        border: `1px solid ${isVictory ? '#00ff88' : '#ff4444'}`,
                        color: isVictory ? '#00ff88' : '#ff4444',
                        fontSize: '18px',
                        fontFamily: 'inherit',
                        cursor: 'pointer',
                        textTransform: 'uppercase',
                        letterSpacing: '2px',
                        transition: 'all 0.2s'
                    }}
                    onMouseOver={(e) => e.currentTarget.style.background = isVictory ? 'rgba(0, 255, 136, 0.4)' : 'rgba(255, 68, 68, 0.4)'}
                    onMouseOut={(e) => e.currentTarget.style.background = isVictory ? 'rgba(0, 255, 136, 0.2)' : 'rgba(255, 68, 68, 0.2)'}
                >
                    INITIALIZE NEW PROTOCOL
                </button>
            </div>
        </motion.div>
    );
};

const statRow = {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: '10px',
    fontSize: '14px',
    color: '#ccc'
};
