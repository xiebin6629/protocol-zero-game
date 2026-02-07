/**
 * App - Main application component for Protocol Zero
 * A strategic conquest game with drag-to-attack mechanics
 */

import { useEffect, useCallback, useState } from 'react';
import { GameCanvas, GameUI, GameScene, PostProcessing, RadialMenu, BootSequence, ResultScreen } from './components';
import { useGameStore } from './state';
import { getMediator, NODE_EVENTS } from './core';
import { AudioSystem } from './audio/AudioSystem';
import { CameraShake, PerformanceMonitor } from './utils';
import { DebugPanel } from './debug/DebugPanel';
import './App.css';

/**
 * App Component
 * The main entry point for Protocol Zero
 */
function App() {
  // Debug mode toggle
  const [showDebug, setShowDebug] = useState(false);

  // Store selectors
  const gameStatus = useGameStore((state) => state.gameStatus);
  const setGameStatus = useGameStore((state) => state.setGameStatus);
  const updateNodeUnits = useGameStore((state) => state.updateNodeUnits);
  const showFPS = useGameStore((state) => state.showFPS);
  const radialMenuOpen = useGameStore((state) => state.radialMenuOpen);
  const radialMenuPosition = useGameStore((state) => state.radialMenuPosition);
  const radialMenuNodeId = useGameStore((state) => state.radialMenuNodeId);
  const nodes = useGameStore((state) => state.nodes);
  const nodeUnitCounts = useGameStore((state) => state.nodeUnitCounts);

  // Store actions
  const closeRadialMenu = useGameStore((state) => state.closeRadialMenu);

  // Get node for radial menu
  const radialMenuNode = radialMenuNodeId ? nodes.get(radialMenuNodeId) : null;

  // Toggle debug panel with F12 or backtick
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '`' || e.key === 'F9') {
        setShowDebug((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Subscribe to mediator events
  useEffect(() => {
    // Subscribe to unit changes from the mediator
    const unitsSubscription = getMediator().subscribe(
      NODE_EVENTS.UNITS_CHANGED,
      (_, data) => {
        const eventData = data as { nodeId: string; units: number };
        updateNodeUnits(eventData.nodeId, eventData.units);
      }
    );

    // Subscribe to node capture events
    const captureSubscription = getMediator().subscribe(
      NODE_EVENTS.NODE_CAPTURED,
      (_, data) => {
        const eventData = data as { nodeId: string; previousFaction: string; newFaction: string };
        console.log(`[Game] Sector ${eventData.nodeId} captured! ${eventData.previousFaction} → ${eventData.newFaction}`);
      }
    );

    return () => {
      getMediator().unsubscribe(NODE_EVENTS.UNITS_CHANGED, unitsSubscription);
      getMediator().unsubscribe(NODE_EVENTS.NODE_CAPTURED, captureSubscription);
    };
  }, [updateNodeUnits]);

  // Prevent context menu on canvas
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
  }, []);

  return (
    <div className="app-container" onContextMenu={handleContextMenu}>
      {/* Audio System (invisible) */}
      <AudioSystem />

      {/* Boot Sequence */}
      {gameStatus === 'booting' && (
        <BootSequence onComplete={() => setGameStatus('playing')} />
      )}

      {/* Result Screen */}
      {(gameStatus === 'victory' || gameStatus === 'defeat') && <ResultScreen />}

      {/* 3D Game Canvas */}
      <div style={{
        position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
        opacity: gameStatus === 'booting' ? 0 : 1,
        transition: 'opacity 0.5s ease-in',
        pointerEvents: (gameStatus === 'playing' || gameStatus === 'paused') ? 'auto' : 'none'
      }}>
        <GameCanvas>
          {/* Post-processing effects */}
          <PostProcessing
            bloomEnabled={true}
            bloomIntensity={1.2}
            scanlineEnabled={true}
            vignetteEnabled={true}
          />

          {/* Camera shake effect */}
          <CameraShake />

          {/* Performance Monitor */}
          <PerformanceMonitor visible={showFPS} />

          {/* Main game scene */}
          <GameScene />
        </GameCanvas>
      </div>

      {/* 2D UI Overlay */}
      {(gameStatus === 'playing' || gameStatus === 'paused') && <GameUI />}

      {/* Radial Menu for Protocol Selection */}
      {(gameStatus === 'playing' || gameStatus === 'paused') && radialMenuOpen && radialMenuNode && radialMenuPosition && (
        <RadialMenu
          position={radialMenuPosition}
          nodeId={radialMenuNode.id}
          currentProtocol={radialMenuNode.protocol}
          currentUnits={nodeUnitCounts.get(radialMenuNode.id) ?? radialMenuNode.units}
          onClose={closeRadialMenu}
        />
      )}

      {/* Debug Panel (toggle with F9 or backtick) */}
      {showDebug && <DebugPanel />}

      {/* Debug hint */}
      <div style={debugHintStyle}>
        Press ` or F9 for Debug Panel
      </div>
    </div>
  );
}

const debugHintStyle: React.CSSProperties = {
  position: 'fixed',
  bottom: '10px',
  right: '10px',
  color: 'rgba(255, 255, 255, 0.3)',
  fontSize: '10px',
  fontFamily: 'monospace',
  pointerEvents: 'none',
};

export default App;
