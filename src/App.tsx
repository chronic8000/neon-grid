import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, Timer, Layers, RefreshCw, Play, Info } from 'lucide-react';
import confetti from 'canvas-confetti';

// --- Constants & Types ---

const GRID_SIZE = 16;
const INITIAL_TIMER = 15;
const TIMER_BONUS = 5;
const TARGET_LINES = 100;

type Point = { x: number; y: number };

interface Shape {
  id: string;
  points: Point[];
  color: string;
}

const SHAPES: Shape[] = [
  { id: 'I', points: [{x:0,y:0}, {x:1,y:0}, {x:2,y:0}, {x:3,y:0}], color: '#00f0f0' },
  { id: 'J', points: [{x:0,y:0}, {x:0,y:1}, {x:1,y:1}, {x:2,y:1}], color: '#0000f0' },
  { id: 'L', points: [{x:2,y:0}, {x:0,y:1}, {x:1,y:1}, {x:2,y:1}], color: '#f0a000' },
  { id: 'O', points: [{x:0,y:0}, {x:1,y:0}, {x:0,y:1}, {x:1,y:1}], color: '#f0f000' },
  { id: 'S', points: [{x:1,y:0}, {x:2,y:0}, {x:0,y:1}, {x:1,y:1}], color: '#00f000' },
  { id: 'T', points: [{x:1,y:0}, {x:0,y:1}, {x:1,y:1}, {x:2,y:1}], color: '#a000f0' },
  { id: 'Z', points: [{x:0,y:0}, {x:1,y:0}, {x:1,y:1}, {x:2,y:1}], color: '#f00000' },
];

type GameState = 'INTRO' | 'PLAYING' | 'GAMEOVER';

// --- Helper Functions ---

const getRandomShape = () => {
  const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  return { ...shape, instanceId: Math.random().toString(36).substr(2, 9) };
};

// --- Components ---

export default function App() {
  const [gameState, setGameState] = useState<GameState>('INTRO');
  const [grid, setGrid] = useState<(string | null)[][]>(
    Array(GRID_SIZE).fill(null).map(() => Array(GRID_SIZE).fill(null))
  );
  const [currentShape, setCurrentShape] = useState<Shape & { instanceId: string }>(getRandomShape());
  const [nextShape, setNextShape] = useState<Shape & { instanceId: string }>(getRandomShape());
  const [score, setScore] = useState(0);
  const [linesLeft, setLinesLeft] = useState(TARGET_LINES);
  const [timeLeft, setTimeLeft] = useState(INITIAL_TIMER);
  const [hoverPos, setHoverPos] = useState<Point | null>(null);
  const [clearingLines, setClearingLines] = useState<{ rows: number[], cols: number[] }>({ rows: [], cols: [] });

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // --- Game Logic ---

  const startGame = () => {
    setGrid(Array(GRID_SIZE).fill(null).map(() => Array(GRID_SIZE).fill(null)));
    setScore(0);
    setLinesLeft(TARGET_LINES);
    setTimeLeft(INITIAL_TIMER);
    setCurrentShape(getRandomShape());
    setNextShape(getRandomShape());
    setGameState('PLAYING');
  };

  const gameOver = useCallback(() => {
    setGameState('GAMEOVER');
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  useEffect(() => {
    if (gameState === 'PLAYING') {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            gameOver();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState, gameOver]);

  const isValidMove = (pos: Point, shape: Shape) => {
    return shape.points.every((p) => {
      const x = pos.x + p.x;
      const y = pos.y + p.y;
      return x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE && grid[y][x] === null;
    });
  };

  const checkLines = (newGrid: (string | null)[][]) => {
    const rowsToClear: number[] = [];
    const colsToClear: number[] = [];

    // Check rows
    for (let y = 0; y < GRID_SIZE; y++) {
      if (newGrid[y].every((cell) => cell !== null)) {
        rowsToClear.push(y);
      }
    }

    // Check columns
    for (let x = 0; x < GRID_SIZE; x++) {
      let full = true;
      for (let y = 0; y < GRID_SIZE; y++) {
        if (newGrid[y][x] === null) {
          full = false;
          break;
        }
      }
      if (full) colsToClear.push(x);
    }

    return { rowsToClear, colsToClear };
  };

  const placePiece = (pos: Point) => {
    if (!isValidMove(pos, currentShape)) return;

    const newGrid = grid.map(row => [...row]);
    currentShape.points.forEach((p) => {
      newGrid[pos.y + p.y][pos.x + p.x] = currentShape.color;
    });

    const { rowsToClear, colsToClear } = checkLines(newGrid);
    const totalCleared = rowsToClear.length + colsToClear.length;

    if (totalCleared > 0) {
      setClearingLines({ rows: rowsToClear, cols: colsToClear });
      
      // Flashy effect
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: [currentShape.color, '#ffffff']
      });

      setTimeout(() => {
        const finalGrid = newGrid.map((row, y) => 
          row.map((cell, x) => {
            if (rowsToClear.includes(y) || colsToClear.includes(x)) return null;
            return cell;
          })
        );
        setGrid(finalGrid);
        setClearingLines({ rows: [], cols: [] });
        setLinesLeft(prev => Math.max(0, prev - totalCleared));
        setScore(prev => prev + (totalCleared * 100));
        // Reset timer to 15s + bonus for cleared lines
        setTimeLeft(INITIAL_TIMER + (totalCleared * TIMER_BONUS));
      }, 400);
    } else {
      setGrid(newGrid);
      setScore(prev => prev + 10);
      // Reset timer to 15s on every placement
      setTimeLeft(INITIAL_TIMER);
    }

    setCurrentShape(nextShape);
    setNextShape(getRandomShape());
  };

  const rotateCurrentShape = (e: React.MouseEvent) => {
    e.preventDefault();
    if (gameState !== 'PLAYING') return;

    setCurrentShape(prev => {
      // Rotate points: (x, y) -> (-y, x)
      const rotatedPoints = prev.points.map(p => ({
        x: -p.y,
        y: p.x
      }));

      // Normalize points so the top-left is at (0,0) or positive
      const minX = Math.min(...rotatedPoints.map(p => p.x));
      const minY = Math.min(...rotatedPoints.map(p => p.y));

      const normalizedPoints = rotatedPoints.map(p => ({
        x: p.x - minX,
        y: p.y - minY
      }));

      return { ...prev, points: normalizedPoints };
    });
  };

  // --- Render Helpers ---

  const renderGrid = () => {
    return grid.map((row, y) => (
      row.map((cell, x) => {
        const isHovered = hoverPos && currentShape.points.some(p => p.x + hoverPos.x === x && p.y + hoverPos.y === y);
        const isValid = hoverPos && isValidMove(hoverPos, currentShape);
        const isClearing = clearingLines.rows.includes(y) || clearingLines.cols.includes(x);

        return (
          <div
            key={`${x}-${y}`}
            className={`w-full aspect-square border-[0.5px] border-zinc-800 transition-all duration-200 relative
              ${isClearing ? 'bg-white brightness-200 scale-110 z-10' : ''}
            `}
            onMouseEnter={() => setHoverPos({ x, y })}
            onClick={() => placePiece({ x, y })}
          >
            {cell && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="w-full h-full"
                style={{ backgroundColor: cell, boxShadow: `0 0 10px ${cell}` }}
              />
            )}
            {isHovered && !cell && (
              <div
                className={`w-full h-full absolute top-0 left-0 opacity-40 ${isValid ? '' : 'bg-red-500/50'}`}
                style={{ backgroundColor: isValid ? currentShape.color : undefined }}
              />
            )}
          </div>
        );
      })
    ));
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4 font-mono select-none">
      
      {/* --- Intro Screen --- */}
      <AnimatePresence>
        {gameState === 'INTRO' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.1 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-zinc-950/90 backdrop-blur-md p-8 text-center"
          >
            <motion.h1 
              className="text-6xl md:text-8xl font-display font-bold mb-4 tracking-tighter text-emerald-400 neon-text"
              animate={{ filter: ['brightness(1)', 'brightness(1.5)', 'brightness(1)'] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              NEON GRID
            </motion.h1>
            <p className="text-zinc-400 text-lg mb-12 max-w-md">
              Clear <span className="text-emerald-400 font-bold">100 lines</span> to win. 
              Place shapes, complete lines, and don't let the timer hit zero.
            </p>
            <button
              onClick={startGame}
              className="group relative px-12 py-4 bg-emerald-500 text-zinc-950 font-bold text-xl rounded-full overflow-hidden transition-all hover:scale-105 active:scale-95"
            >
              <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
              <span className="relative flex items-center gap-2">
                <Play className="fill-current" /> START MISSION
              </span>
            </button>
            <div className="mt-12 flex gap-8 text-zinc-500 text-sm">
              <div className="flex items-center gap-2"><Info size={16} /> 15s per move</div>
              <div className="flex items-center gap-2"><Layers size={16} /> 16x16 Grid</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- Game Over Screen --- */}
      <AnimatePresence>
        {gameState === 'GAMEOVER' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-red-950/90 backdrop-blur-xl p-8 text-center"
          >
            <h2 className="text-6xl font-display font-bold mb-2 text-red-500 neon-text">MISSION FAILED</h2>
            <p className="text-zinc-300 mb-8">The grid has consumed your time.</p>
            
            <div className="bg-zinc-900/50 p-8 rounded-2xl border border-red-500/30 mb-8 min-w-[300px]">
              <div className="text-zinc-500 uppercase text-xs tracking-widest mb-1">Final Score</div>
              <div className="text-5xl font-display font-bold text-white mb-4">{score}</div>
              <div className="text-zinc-500 uppercase text-xs tracking-widest mb-1">Lines Remaining</div>
              <div className="text-3xl font-display font-bold text-emerald-400">{linesLeft}</div>
            </div>

            <button
              onClick={startGame}
              className="flex items-center gap-2 px-8 py-4 bg-white text-zinc-950 font-bold rounded-xl hover:bg-zinc-200 transition-colors"
            >
              <RefreshCw size={20} /> TRY AGAIN
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- Main Game Interface --- */}
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Sidebar: Stats */}
        <div className="lg:col-span-3 space-y-4 order-2 lg:order-1">
          <div className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl">
            <div className="flex items-center gap-3 text-zinc-500 mb-2">
              <Trophy size={18} />
              <span className="text-xs font-bold tracking-widest uppercase">Score</span>
            </div>
            <div className="text-4xl font-display font-bold text-white">{score}</div>
          </div>

          <div className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl">
            <div className="flex items-center gap-3 text-zinc-500 mb-2">
              <Layers size={18} />
              <span className="text-xs font-bold tracking-widest uppercase">Lines Left</span>
            </div>
            <div className="text-4xl font-display font-bold text-emerald-400">{linesLeft}</div>
            <div className="mt-4 h-2 bg-zinc-800 rounded-full overflow-hidden">
              <motion.div 
                className="h-full bg-emerald-500"
                initial={{ width: '100%' }}
                animate={{ width: `${(linesLeft / TARGET_LINES) * 100}%` }}
              />
            </div>
          </div>

          <div className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl overflow-hidden relative">
            <div className="flex items-center gap-3 text-zinc-500 mb-2">
              <Timer size={18} />
              <span className="text-xs font-bold tracking-widest uppercase">Time</span>
            </div>
            <div className={`text-4xl font-display font-bold transition-colors ${timeLeft < 5 ? 'text-red-500 animate-pulse' : 'text-white'}`}>
              {timeLeft}s
            </div>
            <motion.div 
              className="absolute bottom-0 left-0 h-1 bg-red-500"
              animate={{ width: `${(timeLeft / 60) * 100}%` }}
              transition={{ duration: 1 }}
            />
          </div>
        </div>

        {/* Center: Grid */}
        <div className="lg:col-span-6 order-1 lg:order-2">
          <div className="bg-zinc-900 p-2 rounded-xl border-4 border-zinc-800 shadow-2xl">
            <div 
              className="grid grid-cols-16 gap-0 bg-zinc-950 border border-zinc-800 cursor-crosshair overflow-hidden"
              onMouseLeave={() => setHoverPos(null)}
              onContextMenu={rotateCurrentShape}
            >
              {renderGrid()}
            </div>
          </div>
          <div className="mt-4 text-center text-zinc-600 text-xs uppercase tracking-[0.2em]">
            Click to place • Right-click to rotate
          </div>
        </div>

        {/* Right Sidebar: Next Piece */}
        <div className="lg:col-span-3 order-3">
          <div className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl">
            <div className="flex items-center gap-3 text-zinc-500 mb-6">
              <RefreshCw size={18} />
              <span className="text-xs font-bold tracking-widest uppercase">Next Piece</span>
            </div>
            <div className="flex items-center justify-center p-8 bg-zinc-950 rounded-xl border border-zinc-800 h-40 relative overflow-hidden">
              <div className="grid grid-cols-4 grid-rows-2 gap-1 scale-150">
                {Array(8).fill(null).map((_, i) => {
                  const x = i % 4;
                  const y = Math.floor(i / 4);
                  const isActive = nextShape.points.some(p => p.x === x && p.y === y);
                  return (
                    <div 
                      key={i} 
                      className="w-4 h-4 rounded-sm transition-colors duration-500"
                      style={{ backgroundColor: isActive ? nextShape.color : '#18181b' }}
                    />
                  );
                })}
              </div>
              {/* Decorative scanline */}
              <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-transparent via-white/5 to-transparent h-1/2 animate-bounce opacity-20" />
            </div>
          </div>

          <div className="mt-8 p-6 border border-zinc-800/50 rounded-2xl">
            <h3 className="text-zinc-500 text-xs font-bold uppercase mb-4">How to Play</h3>
            <ul className="space-y-3 text-sm text-zinc-400">
              <li className="flex gap-2">
                <span className="text-emerald-500">01</span>
                Place shapes on the 16x16 grid.
              </li>
              <li className="flex gap-2">
                <span className="text-emerald-500">02</span>
                Complete full rows or columns.
              </li>
              <li className="flex gap-2">
                <span className="text-emerald-500">03</span>
                Each line adds +5s to your timer.
              </li>
              <li className="flex gap-2">
                <span className="text-emerald-500">04</span>
                Right-click to rotate the current piece.
              </li>
              <li className="flex gap-2">
                <span className="text-emerald-500">05</span>
                Reach 0 lines left to win!
              </li>
            </ul>
          </div>
        </div>

      </div>

      {/* Background Grid Decoration */}
      <div className="fixed inset-0 -z-10 opacity-20 pointer-events-none">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:40px_40px]" />
        <div className="absolute inset-0 bg-radial-gradient from-emerald-500/10 via-transparent to-transparent" />
      </div>

    </div>
  );
}
