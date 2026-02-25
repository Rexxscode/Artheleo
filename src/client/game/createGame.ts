import Phaser from "phaser";
import { BootScene } from "@/src/client/scenes/BootScene";
import { LobbyScene } from "@/src/client/scenes/LobbyScene";
import { UIScene } from "@/src/client/scenes/UIScene";
import { WorldScene } from "@/src/client/scenes/WorldScene";

export function createGame(parent: string | HTMLElement): Phaser.Game {
  const width =
    typeof parent === "string"
      ? window.innerWidth
      : Math.max(1, parent.clientWidth || window.innerWidth);
  const height =
    typeof parent === "string"
      ? window.innerHeight
      : Math.max(1, parent.clientHeight || window.innerHeight);

  return new Phaser.Game({
    type: Phaser.AUTO,
    width,
    height,
    parent,
    backgroundColor: "#0b1220",
    render: {
      antialias: false,
      pixelArt: true,
      roundPixels: true,
    },
    physics: {
      default: "arcade",
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false,
      },
    },
    scene: [BootScene, LobbyScene, WorldScene, UIScene],
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
  });
}
