/**
 * PerformanceMonitor - Utility for tracking and optimizing performance
 * Monitors FPS, draw calls, and memory usage
 */

import { useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';

interface PerformanceStats {
    fps: number;
    drawCalls: number;
    triangles: number;
    memory: number;
}

/**
 * PerformanceMonitor Component
 * Displays performance metrics in development mode
 */
export function PerformanceMonitor({ visible = false }: { visible?: boolean }) {
    const { gl } = useThree();
    const frameCount = useRef(0);
    const lastTime = useRef(performance.now());
    const [_stats, setStats] = useState<PerformanceStats>({
        fps: 60,
        drawCalls: 0,
        triangles: 0,
        memory: 0,
    });

    useFrame(() => {
        frameCount.current++;

        const now = performance.now();
        const delta = now - lastTime.current;

        // Update stats every second
        if (delta >= 1000) {
            const fps = Math.round((frameCount.current * 1000) / delta);
            const info = gl.info;

            setStats({
                fps,
                drawCalls: info.render.calls,
                triangles: info.render.triangles,
                memory: (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize
                    ? Math.round((performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize / 1024 / 1024)
                    : 0,
            });

            frameCount.current = 0;
            lastTime.current = now;
        }
    });

    if (!visible) return null;

    return (
        <group>
            <Html as="div" fullscreen style={{ pointerEvents: 'none', zIndex: 9000 }}>
                <div style={{
                    position: 'absolute',
                    bottom: '5px',
                    right: '5px',
                    display: 'flex',
                    gap: '15px',
                    color: 'rgba(0, 255, 136, 0.6)',
                    fontFamily: '"JetBrains Mono", monospace',
                    fontSize: '10px',
                    textShadow: '0 1px 2px rgba(0,0,0,0.8)',
                    background: 'rgba(0, 0, 0, 0.3)',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    backdropFilter: 'blur(2px)'
                }}>
                    <span>FPS: {_stats.fps}</span>
                    <span>DRAWS: {_stats.drawCalls}</span>
                    <span>TRIS: {_stats.triangles}</span>
                    <span>MEM: {_stats.memory}MB</span>
                </div>
            </Html>
        </group>
    );
}

/**
 * usePerformanceStats Hook
 * Returns current performance statistics
 */
export function usePerformanceStats() {
    const { gl } = useThree();
    const [stats, setStats] = useState<PerformanceStats>({
        fps: 60,
        drawCalls: 0,
        triangles: 0,
        memory: 0,
    });

    const frameCount = useRef(0);
    const lastTime = useRef(performance.now());

    useFrame(() => {
        frameCount.current++;

        const now = performance.now();
        const delta = now - lastTime.current;

        if (delta >= 1000) {
            const fps = Math.round((frameCount.current * 1000) / delta);
            const info = gl.info;

            setStats({
                fps,
                drawCalls: info.render.calls,
                triangles: info.render.triangles,
                memory: 0,
            });

            frameCount.current = 0;
            lastTime.current = now;
        }
    });

    return stats;
}

/**
 * Memory cleanup utility
 * Disposes Three.js resources properly
 */
export function disposeObject(obj: { geometry?: { dispose: () => void }; material?: { dispose: () => void } | Array<{ dispose: () => void }> }) {
    if (obj.geometry) {
        obj.geometry.dispose();
    }

    if (obj.material) {
        if (Array.isArray(obj.material)) {
            obj.material.forEach((mat) => mat.dispose());
        } else {
            obj.material.dispose();
        }
    }
}
