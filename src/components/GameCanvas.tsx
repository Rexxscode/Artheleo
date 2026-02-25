"use client";

import type Phaser from "phaser";
import { useEffect, useRef } from "react";

export default function GameCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let mounted = true;
    let gameInstance: Phaser.Game | null = null;

    void import("@/src/client/game/createGame").then(({ createGame }) => {
      if (!mounted || !containerRef.current) {
        return;
      }
      gameInstance = createGame(containerRef.current);
    });

    return () => {
      mounted = false;
      gameInstance?.destroy(true);
      gameInstance = null;
    };
  }, []);

  return (
    <section className="game-frame">
      <div ref={containerRef} className="game-root" />
    </section>
  );
}
