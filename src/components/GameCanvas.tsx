/**
 * GameCanvas - Main canvas component with 2D top-down orthographic view
 * Sets up the Three.js scene with proper lighting and camera
 */

import type { ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrthographicCamera } from '@react-three/drei';

interface GameCanvasProps {
    children?: ReactNode;
}

/**
 * GameCanvas Component
 * Provides the 2D top-down view for the game
 */
export function GameCanvas({ children }: GameCanvasProps) {
    return (
        <Canvas
            style={{
                width: '100vw',
                height: '100vh',
                background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 50%, #0f0f1a 100%)'
            }}
            gl={{ antialias: true, alpha: false }}
            dpr={[1, 2]}
        >
            {/* Orthographic camera for 2D top-down view */}
            <OrthographicCamera
                makeDefault
                position={[0, 20, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
                zoom={25}
                near={0.1}
                far={100}
            />

            {/* Ambient lighting */}
            <ambientLight intensity={0.6} />

            {/* Top-down directional light */}
            <directionalLight
                position={[0, 10, 0]}
                intensity={0.8}
                color="#ffffff"
            />

            {/* Subtle point lights for neon glow effect */}
            <pointLight position={[-5, 5, -5]} intensity={0.3} color="#00ff88" />
            <pointLight position={[5, 5, 5]} intensity={0.3} color="#ff4444" />

            {/* Grid for visual reference */}
            <gridHelper
                args={[60, 60, '#1a1a3a', '#0a0a1a']}
                rotation={[0, 0, 0]}
                position={[0, -0.1, 0]}
            />

            {/* Children (game scene, post-processing, etc.) */}
            {children}
        </Canvas>
    );
}
