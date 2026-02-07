import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export const BootSequence: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
    const [lines, setLines] = useState<string[]>([]);
    const [isReady, setIsReady] = useState(false);
    const [isExiting, setIsExiting] = useState(false);

    const bootLines = [
        "INITIALIZING PROTOCOL_ZERO_CORE...",
        "LOADING_KERNEL_MODULES...",
        "BYPASSING SECTOR FIREWALLS... [SUCCESS]",
        "ESTABLISHING NEURAL LINK... [STABLE]",
        "SYNCING_TACTICAL_FEED...",
    ];

    useEffect(() => {
        let currentIndex = 0;

        const interval = setInterval(() => {
            if (currentIndex < bootLines.length) {
                setLines(prev => [...prev, bootLines[currentIndex]]);
                currentIndex++;
            } else {
                clearInterval(interval);
                setIsReady(true);
            }
        }, 150); // 150ms per line

        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        const handleKeyPress = () => {
            if (isReady && !isExiting) {
                setIsExiting(true);
                setTimeout(onComplete, 500); // Match exit duration
            }
        };

        if (isReady) {
            window.addEventListener('keydown', handleKeyPress);
            window.addEventListener('click', handleKeyPress);
        }

        return () => {
            window.removeEventListener('keydown', handleKeyPress);
            window.removeEventListener('click', handleKeyPress);
        };
    }, [isReady, isExiting, onComplete]);

    return (
        <AnimatePresence>
            {!isExiting && (
                <motion.div
                    initial={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.5 } }}
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        backgroundColor: '#000',
                        zIndex: 9999,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'flex-start',
                        alignItems: 'flex-start',
                        padding: '40px',
                        fontFamily: '"JetBrains Mono", "Fira Code", monospace',
                        color: '#0f0',
                        overflow: 'hidden'
                    }}
                >
                    <div style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.15), rgba(0,0,0,0.15) 1px, transparent 1px, transparent 2px)',
                        pointerEvents: 'none',
                        zIndex: 2
                    }} />

                    {lines.map((line, index) => (
                        <motion.div
                            key={index}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.3 }}
                            style={{ marginBottom: '10px', fontSize: '16px', textShadow: '0 0 5px #0f0' }}
                        >
                            {`> ${line}`}
                        </motion.div>
                    ))}

                    {isReady && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: [0, 1, 0] }}
                            transition={{ repeat: Infinity, duration: 1.5 }}
                            style={{
                                marginTop: '40px',
                                fontSize: '18px',
                                color: '#0ff',
                                textShadow: '0 0 8px #0ff',
                                alignSelf: 'center'
                            }}
                        >
                            PRESS ANY KEY TO BREACH
                        </motion.div>
                    )}
                </motion.div>
            )}
        </AnimatePresence>
    );
};
