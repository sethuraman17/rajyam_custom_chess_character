import { Application, Assets, Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import gsap from "gsap";
import type { Move, Square } from "chess.js";
import { pieceLayout, motionStyle } from "@/config/characters";
import { pieceKey, pieceTextures } from "@/config/assets";
import { particleDensity, resolutionCap } from "@/config/game";
import { ParticleField } from "@/game/effects/ParticleField";
import { castleRook, enPassantSquare, gridToSquare, squareIsLight, squareToGrid } from "@/game/rendering/geometry";
import { createLetterTexture, createMarbleTexture, createShadowTexture } from "@/game/rendering/marble";
import type { GraphicsQuality, Orientation, PieceKey, SessionState } from "@/types/game";

interface PieceView {
  key: PieceKey;
  root: Container;
  sprite: Sprite;
  shadow: Sprite;
}

interface Metrics {
  originX: number;
  originY: number;
  board: number;
  square: number;
  viewW: number;
  viewH: number;
}

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

export class BoardStage {
  onSquare: (square: Square) => void = () => undefined;
  onDrop: (from: Square, to: Square) => "accepted" | "rejected" | "promotion" = () => "rejected";
  onReady: () => void = () => undefined;
  onError: (message: string) => void = () => undefined;

  fps = 0;
  private app: Application | null = null;
  private camera = new Container();
  private world = new Container();
  private frame = new Graphics();
  private squares = new Container();
  private hints = new Graphics();
  private checkGlow = new Graphics();
  private labels = new Container();
  private pieceLayer = new Container();
  private fxLayer = new Container();
  private particles!: ParticleField;
  private lightTex!: Texture;
  private darkTex!: Texture;
  private shadowTex!: Texture;
  private textures = new Map<PieceKey, Texture>();
  private pieces = new Map<Square, PieceView>();
  private metrics: Metrics = { originX: 0, originY: 0, board: 0, square: 0, viewW: 0, viewH: 0 };
  private orientation: Orientation = "white";
  private latestFen = "";
  private syncedFen = "";
  private syncedOrientation: Orientation | null = null;
  private animating = false;
  private destroyed = false;
  private mounted = false;
  private timeline: gsap.core.Timeline | null = null;
  private finishAnim: (() => void) | null = null;
  private checkTween: gsap.core.Tween | null = null;
  private drag: { from: Square; view: PieceView; pointerId: number } | null = null;
  private pointer: { square: Square | null; x: number; y: number; moved: boolean } | null = null;
  private hover: Square | null = null;
  private view: SessionState | null = null;
  private cinematic = true;
  private reduced = false;
  private quality: GraphicsQuality = "high";
  private frames = 0;
  private fpsStamp = 0;
  private labelNodes: Text[] = [];
  private missing: string[] = [];

  async mount(host: HTMLElement, quality: GraphicsQuality) {
    this.quality = quality;
    const app = new Application();
    const resolution = resolutionCap(quality, window.devicePixelRatio || 1);
    try {
      await app.init({
        resizeTo: host,
        backgroundAlpha: 0,
        antialias: true,
        autoDensity: true,
        resolution,
        preference: "webgl",
        powerPreference: "high-performance",
      });
    } catch (error) {
      this.onError(error instanceof Error ? error.message : "This browser could not start the board renderer.");
      return;
    }
    if (this.destroyed) {
      try {
        app.destroy({ removeView: true }, { children: true, texture: false });
      } catch (error) {
        console.warn("Board renderer cleanup failed", error);
      }
      return;
    }
    this.app = app;
    this.mounted = true;
    this.app.canvas.style.touchAction = "none";
    host.appendChild(this.app.canvas);
    this.pieceLayer.sortableChildren = true;
    this.particles = new ParticleField(this.fxLayer);
    this.particles.density = this.reduced ? 0 : particleDensity(quality);
    this.camera.addChild(this.world);
    this.world.addChild(this.frame, this.squares, this.checkGlow, this.hints, this.pieceLayer, this.labels, this.fxLayer);
    this.app.stage.addChild(this.camera);
    this.lightTex = createMarbleTexture("light");
    this.darkTex = createMarbleTexture("dark");
    this.shadowTex = createShadowTexture();
    await this.loadTextures();
    if (this.destroyed) return;
    this.layout();
    this.app.renderer.on("resize", () => this.layout());
    this.fpsStamp = performance.now();
    this.app.ticker.add((ticker) => {
      this.frames += 1;
      const now = performance.now();
      if (now - this.fpsStamp >= 500) {
        this.fps = (this.frames * 1000) / (now - this.fpsStamp);
        this.frames = 0;
        this.fpsStamp = now;
        host.dataset.fps = this.fps.toFixed(0);
      }
      this.particles.update(ticker.deltaMS);
      if (!this.drag) {
        for (const view of this.pieces.values()) view.root.zIndex = view.root.y;
      }
    });
    this.app.canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    if (this.missing.length) {
      this.onError(`Some artwork failed to load: ${this.missing.join(", ")}. A gold stand-in is being used.`);
    }
    this.onReady();
    if (this.view) this.apply(this.view);
  }

  setPresentation(options: { cinematic: boolean; reduced: boolean; quality: GraphicsQuality }) {
    this.cinematic = options.cinematic;
    this.reduced = options.reduced;
    this.quality = options.quality;
    if (this.particles) this.particles.density = options.reduced ? 0 : particleDensity(options.quality);
  }

  apply(state: SessionState) {
    this.view = state;
    this.orientation = state.orientation;
    this.latestFen = state.fen;
    if (!this.mounted || !this.app?.renderer) return;
    if (this.metrics.viewW !== this.app.screen.width || this.metrics.viewH !== this.app.screen.height) this.layout();
    this.drawHints(state);
    if (this.animating || this.drag) return;
    if (this.syncedFen !== state.fen || this.syncedOrientation !== state.orientation) {
      this.syncPieces(state.fen);
      this.syncedOrientation = state.orientation;
    }
  }

  async animate(move: Move) {
    if (!this.app || this.destroyed) return;
    if (this.reduced) {
      this.syncPieces(this.latestFen);
      return;
    }
    this.animating = true;
    const mover = this.pieces.get(move.from);
    const done = new Promise<void>((resolve) => {
      this.finishAnim = () => {
        this.finishAnim = null;
        resolve();
      };
    });
    const timeline = gsap.timeline({
      onComplete: () => this.finishAnim?.(),
    });
    this.timeline = timeline;
    if (mover) this.tweenPiece(timeline, mover, move.to, move.piece, 0);
    if (move.isKingsideCastle() || move.isQueensideCastle()) {
      const rook = castleRook(move.color, move.isKingsideCastle());
      const rookView = this.pieces.get(rook.from);
      if (rookView) this.tweenPiece(timeline, rookView, rook.to, "r", 0);
    }
    const victimSquare = move.isEnPassant() ? enPassantSquare(move.from, move.to) : move.isCapture() ? move.to : null;
    const victim = victimSquare ? this.pieces.get(victimSquare) : undefined;
    if (victim && mover) {
      timeline.to(victim.sprite, { alpha: 0, duration: this.cinematic ? 0.28 : 0.12 }, ">-0.12");
      timeline.to(victim.root.scale, { x: 0.7, y: 0.7, duration: this.cinematic ? 0.28 : 0.12 }, "<");
      timeline.call(() => this.captureFx(move, victim), undefined, ">-0.05");
    } else if (move.piece === "b" && this.cinematic) {
      timeline.call(() => this.trail(move.to), undefined, 0.12);
    }
    if (move.san.includes("#") && this.cinematic) {
      timeline.call(() => this.mateFx(move), undefined, ">");
    }
    await done;
    this.timeline = null;
    this.animating = false;
    if (!this.destroyed) this.syncPieces(this.latestFen);
  }

  interrupt() {
    this.timeline?.kill();
    this.finishAnim?.();
    this.timeline = null;
    this.animating = false;
    this.drag = null;
    this.pointer = null;
    if (!this.destroyed && this.latestFen) this.syncPieces(this.latestFen);
  }

  destroy() {
    this.destroyed = true;
    this.interrupt();
    this.checkTween?.kill();
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    this.particles?.destroy();
    if (this.mounted) this.safeDestroyApp();
  }

  private safeDestroyApp() {
    const app = this.app;
    this.app = null;
    this.mounted = false;
    if (!app) return;
    try {
      app.destroy({ removeView: true }, { children: true, texture: false });
    } catch (error) {
      console.warn("Board renderer cleanup failed", error);
    }
  }

  private async loadTextures() {
    const entries = Object.entries(pieceTextures) as [PieceKey, string][];
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const texture = await Assets.load<Texture>(url);
          this.textures.set(key, texture);
        } catch {
          this.missing.push(key);
          this.textures.set(key, createLetterTexture(key[1] ?? "?"));
        }
      }),
    );
  }

  private layout() {
    const renderer = this.app?.renderer;
    if (!renderer) return;
    const viewW = renderer.screen.width;
    const viewH = renderer.screen.height;
    if (!viewW || !viewH) return;
    const margin = Math.max(26, Math.min(viewW, viewH) * 0.065);
    const board = Math.min(viewW, viewH) - margin * 2;
    const square = board / 8;
    this.metrics = {
      originX: (viewW - board) / 2,
      originY: (viewH - board) / 2,
      board,
      square,
      viewW,
      viewH,
    };
    this.drawBoard();
    if (!this.animating && !this.drag && this.latestFen) this.syncPieces(this.latestFen);
    if (this.view) this.drawHints(this.view);
  }

  private drawBoard() {
    const { originX, originY, board, square } = this.metrics;
    const pad = Math.max(12, square * 0.16);
    this.frame.clear();
    this.frame
      .roundRect(originX - pad - 10, originY - pad - 10, board + (pad + 10) * 2, board + (pad + 10) * 2, 22)
      .fill({ color: 0x120e0a });
    this.frame
      .roundRect(originX - pad, originY - pad, board + pad * 2, board + pad * 2, 16)
      .fill({ color: 0xe6c466 });
    this.frame
      .roundRect(originX - pad + 4, originY - pad + 4, board + pad * 2 - 8, board + pad * 2 - 8, 13)
      .fill({ color: 0x8a6428 });
    this.frame.roundRect(originX - 3, originY - 3, board + 6, board + 6, 6).fill({ color: 0x0c0d11 });

    this.squares.removeChildren();
    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const square = gridToSquare(col, row, this.orientation);
        if (!square) continue;
        const sprite = new Sprite(squareIsLight(square) ? this.lightTex : this.darkTex);
        sprite.position.set(originX + col * this.metrics.square, originY + row * this.metrics.square);
        sprite.width = this.metrics.square + 0.5;
        sprite.height = this.metrics.square + 0.5;
        this.squares.addChild(sprite);
      }
    }
    this.drawLabels();
  }

  private drawLabels() {
    const { originX, originY, board, square } = this.metrics;
    if (!this.labelNodes.length) {
      for (let index = 0; index < 16; index += 1) {
        const text = new Text({
          text: "",
          style: { fill: "#b58a45", fontFamily: "Manrope, sans-serif", fontSize: 13, fontWeight: "600" },
        });
        text.anchor.set(0.5);
        this.labels.addChild(text);
        this.labelNodes.push(text);
      }
    }
    const files = this.orientation === "white" ? FILES : [...FILES].reverse();
    const ranks = this.orientation === "white" ? ["8", "7", "6", "5", "4", "3", "2", "1"] : ["1", "2", "3", "4", "5", "6", "7", "8"];
    const fontSize = Math.max(11, this.metrics.square * 0.2);
    for (const node of this.labelNodes) node.style.fontSize = fontSize;
    files.forEach((file, index) => {
      const node = this.labelNodes[index];
      node.text = file;
      node.position.set(originX + index * square + square / 2, originY + board + square * 0.34);
    });
    ranks.forEach((rank, index) => {
      const node = this.labelNodes[8 + index];
      node.text = rank;
      node.position.set(originX - square * 0.32, originY + index * square + square / 2);
    });
  }

  private syncPieces(fen: string) {
    const placement = fen.split(" ")[0] ?? "";
    const wanted = new Map<Square, PieceKey>();
    const ranks = placement.split("/");
    ranks.forEach((rank, rankIndex) => {
      let file = 0;
      for (const char of rank) {
        const empty = Number(char);
        if (empty) {
          file += empty;
          continue;
        }
        const color = char === char.toUpperCase() ? "w" : "b";
        const type = char.toLowerCase() as "p" | "n" | "b" | "r" | "q" | "k";
        const square = `${FILES[file]}${8 - rankIndex}` as Square;
        wanted.set(square, pieceKey(color, type));
        file += 1;
      }
    });
    const unused = [...this.pieces.values()];
    this.pieces.clear();
    for (const [square, key] of wanted) {
      const index = unused.findIndex((view) => view.key === key);
      const view = index >= 0 ? unused.splice(index, 1)[0] : this.createPiece(key);
      if (!view) continue;
      view.sprite.alpha = 1;
      view.sprite.rotation = 0;
      view.sprite.y = 0;
      view.root.scale.set(1);
      view.root.visible = true;
      this.place(view, square, key);
      this.pieces.set(square, view);
    }
    for (const leftover of unused) leftover.root.destroy();
    this.syncedFen = fen;
  }

  private createPiece(key: PieceKey) {
    const texture = this.textures.get(key);
    if (!texture) return null;
    const root = new Container();
    const shadow = new Sprite(this.shadowTex);
    shadow.anchor.set(0.5, 0.5);
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5, 1);
    root.addChild(shadow, sprite);
    this.pieceLayer.addChild(root);
    return { key, root, sprite, shadow };
  }

  private place(view: PieceView, square: Square, key: PieceKey) {
    const point = this.point(square);
    const layout = pieceLayout[key];
    const frame = view.sprite.texture;
    const aspect = frame.width / Math.max(1, frame.height);
    let height = this.metrics.square * layout.maxH;
    let width = height * aspect;
    const maxWidth = this.metrics.square * layout.maxW;
    if (width > maxWidth) {
      width = maxWidth;
      height = width / Math.max(0.01, aspect);
    }
    view.sprite.width = width;
    view.sprite.height = height;
    view.shadow.width = width * 0.62;
    view.shadow.height = this.metrics.square * 0.12;
    view.shadow.y = -height * 0.02;
    view.shadow.alpha = 0.45;
    view.root.position.set(point.cx, point.bottom - this.metrics.square * 0.04);
    view.root.zIndex = view.root.y;
  }

  private point(square: Square) {
    const { col, row } = squareToGrid(square, this.orientation);
    const x = this.metrics.originX + col * this.metrics.square;
    const y = this.metrics.originY + row * this.metrics.square;
    return { x, y, cx: x + this.metrics.square / 2, cy: y + this.metrics.square / 2, bottom: y + this.metrics.square };
  }

  private drawHints(state: SessionState) {
    this.hints.clear();
    const paint = (square: Square, color: number, alpha: number) => {
      const point = this.point(square);
      this.hints.rect(point.x, point.y, this.metrics.square, this.metrics.square).fill({ color, alpha });
    };
    if (state.lastMove) {
      paint(state.lastMove.from, 0xe6c466, 0.2);
      paint(state.lastMove.to, 0xe6c466, 0.28);
    }
    if (state.checkSquare) {
      this.checkGlow.clear();
      const point = this.point(state.checkSquare);
      this.checkGlow.rect(point.x, point.y, this.metrics.square, this.metrics.square).fill({ color: 0xe34d59, alpha: 0.45 });
      if (!this.checkTween && !this.reduced) {
        this.checkTween = gsap.to(this.checkGlow, { alpha: 0.35, duration: 0.7, yoyo: true, repeat: -1 });
      }
    } else {
      this.checkTween?.kill();
      this.checkTween = null;
      this.checkGlow.clear();
      this.checkGlow.alpha = 1;
    }
    if (state.selected) {
      const point = this.point(state.selected);
      this.hints
        .roundRect(point.x + 3, point.y + 3, this.metrics.square - 6, this.metrics.square - 6, 6)
        .stroke({ width: Math.max(2, this.metrics.square * 0.045), color: 0xf4d35e, alpha: 0.95 });
    }
    if (this.hover && this.hover !== state.selected) paint(this.hover, 0xf8eedc, 0.08);
    for (const target of state.legalTargets) {
      const point = this.point(target.to);
      if (target.capture) {
        this.hints
          .circle(point.cx, point.cy, this.metrics.square * 0.36)
          .stroke({ width: Math.max(2.5, this.metrics.square * 0.055), color: 0xe6c466, alpha: 0.95 });
      } else {
        this.hints.circle(point.cx, point.cy, this.metrics.square * 0.11).fill({ color: 0xe6c466, alpha: 0.9 });
      }
    }
  }

  private tweenPiece(timeline: gsap.core.Timeline, view: PieceView, square: Square, piece: Move["piece"], position: number) {
    const point = this.point(square);
    const groundY = point.bottom - this.metrics.square * 0.04;
    const style = motionStyle[piece];
    const pace = view.key.startsWith("b") ? 2.35 : 1;
    const duration = (this.cinematic ? style.duration : Math.min(style.duration, 0.16)) * pace;
    const hop = (this.cinematic ? style.hop : piece === "n" ? 0.2 : 0) * this.metrics.square;
    const baseX = view.sprite.scale.x;
    const baseY = view.sprite.scale.y;
    if (piece === "n" && hop > 0) {
      timeline.to(view.sprite.scale, { x: baseX * 1.08, y: baseY * 0.9, duration: 0.08 }, position);
      const proxy = { t: 0 };
      const startX = view.root.x;
      const startY = view.root.y;
      timeline.to(proxy, {
        t: 1,
        duration,
        ease: "power2.inOut",
        onUpdate: () => {
          const t = proxy.t;
          view.root.x = startX + (point.cx - startX) * t;
          view.root.y = startY + (groundY - startY) * t;
          const arc = Math.sin(Math.PI * t);
          view.sprite.y = -arc * hop;
          view.sprite.rotation = arc * 0.14;
          view.shadow.alpha = 0.45 - arc * 0.25;
          view.shadow.scale.set(1 - arc * 0.35);
        },
      }, position + 0.08);
      timeline.call(() => {
        view.sprite.y = 0;
        view.sprite.rotation = 0;
        view.shadow.alpha = 0.45;
        view.shadow.scale.set(1);
        if (this.cinematic) {
          this.particles.burst({
            x: point.cx,
            y: groundY,
            count: 12,
            colors: [0xc4b59a, 0x8d8374, 0xe6c466],
            speed: 2.2,
            life: 420,
            size: 3.2,
            gravity: 0.18,
            upward: 1.4,
          });
        }
      });
    } else {
      timeline.to(view.root, { x: point.cx, y: groundY, duration, ease: style.ease }, position);
      if (hop > 0) {
        timeline.to(view.sprite, { y: -hop, duration: duration * 0.45, yoyo: true, repeat: 1, ease: "sine.out" }, position);
      }
    }
    timeline.to(view.sprite.scale, { x: baseX * 1.04, y: baseY * 0.94, duration: 0.06 }, ">-0.02");
    timeline.to(view.sprite.scale, { x: baseX, y: baseY, duration: 0.1 });
  }

  private captureFx(move: Move, victim: PieceView) {
    const point = this.point(move.to);
    const colors: Record<string, number[]> = {
      k: [0xf5d98a, 0xd4af37, 0xfff4d2],
      q: [0x701c28, 0xd4af37, 0xf3e4c5],
      n: [0xc4b59a, 0x8d8374, 0xe6c466],
      b: [0xf5d98a, 0xfff1c9, 0xb58a45],
      r: [0x9a9388, 0x5c574e, 0xd4af37],
      p: [0xf5d98a, 0xf8eedc, 0xd4af37],
    };
    this.particles.burst({
      x: point.cx,
      y: point.cy,
      count: move.piece === "r" ? 16 : 12,
      colors: colors[move.piece] ?? [0xf5d98a],
      speed: move.piece === "r" ? 3.4 : 2.6,
      life: 480,
      size: move.piece === "p" ? 2.4 : 3.4,
      gravity: 0.08,
      upward: 1.2,
    });
    if (move.piece === "k" || move.piece === "q" || move.piece === "b") {
      this.particles.ring(point.cx, point.cy, move.piece === "q" ? 0x701c28 : 0xf5d98a, this.metrics.square * 0.7);
    }
    if ((move.piece === "r" || move.piece === "k") && this.cinematic && this.quality !== "low") this.shake();
    void victim;
  }

  private trail(square: Square) {
    const point = this.point(square);
    this.particles.burst({
      x: point.cx,
      y: point.cy,
      count: 8,
      colors: [0xf5d98a, 0xfff6d8],
      speed: 1.4,
      life: 360,
      size: 2.6,
      gravity: -0.02,
      upward: 0.4,
    });
  }

  private mateFx(move: Move) {
    const point = this.point(move.to);
    this.particles.burst({
      x: point.cx,
      y: point.cy - this.metrics.square * 0.2,
      count: 28,
      colors: move.color === "w" ? [0xf5d98a, 0xfff6d8, 0xd4af37] : [0x9aa3b2, 0xf8eedc],
      speed: 3.8,
      life: 700,
      size: 3.5,
      gravity: 0.05,
      upward: 2,
    });
    if (move.color === "w") this.shake();
  }

  private shake() {
    gsap.fromTo(this.camera, { x: 0, y: 0 }, {
      x: 5,
      yoyo: true,
      repeat: 5,
      duration: 0.035,
      onComplete: () => this.camera.position.set(0, 0),
    });
  }

  private localPoint(event: PointerEvent) {
    const renderer = this.app?.renderer;
    const canvas = this.app?.canvas;
    if (!canvas || !renderer) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((event.clientX - rect.left) / rect.width) * renderer.screen.width,
      y: ((event.clientY - rect.top) / rect.height) * renderer.screen.height,
    };
  }

  private squareAt(x: number, y: number) {
    const col = Math.floor((x - this.metrics.originX) / this.metrics.square);
    const row = Math.floor((y - this.metrics.originY) / this.metrics.square);
    return gridToSquare(col, row, this.orientation);
  }

  private onPointerDown = (event: PointerEvent) => {
    if (!this.view || this.view.locked || this.view.outcome || this.animating) return;
    const local = this.localPoint(event);
    if (!local) return;
    const square = this.squareAt(local.x, local.y);
    this.pointer = { square, x: local.x, y: local.y, moved: false };
    const piece = square ? this.pieces.get(square) : undefined;
    if (square && piece && this.view && piece.key.startsWith(this.view.turn)) {
      this.drag = { from: square, view: piece, pointerId: event.pointerId };
    }
  };

  private onPointerMove = (event: PointerEvent) => {
    const local = this.localPoint(event);
    if (!local) return;
    const square = this.squareAt(local.x, local.y);
    if (!this.drag && square !== this.hover) {
      this.hover = square;
      if (this.view) this.drawHints(this.view);
    }
    if (!this.pointer || !this.drag) return;
    if (Math.hypot(local.x - this.pointer.x, local.y - this.pointer.y) > 6) this.pointer.moved = true;
    if (!this.pointer.moved) return;
    this.drag.view.root.position.set(local.x, local.y + this.drag.view.sprite.height * 0.12);
    this.drag.view.root.zIndex = 100000;
    this.drag.view.sprite.rotation = 0;
  };

  private onPointerUp = (event: PointerEvent) => {
    if (!this.pointer) return;
    const local = this.localPoint(event);
    const square = local ? this.squareAt(local.x, local.y) : null;
    const drag = this.drag;
    const moved = this.pointer.moved;
    const from = this.pointer.square;
    this.pointer = null;
    this.drag = null;
    let accepted = false;
    if (drag && moved && from && square && square !== from) {
      accepted = this.onDrop(from, square) === "accepted";
    }
    if (drag && from && !accepted) this.place(drag.view, from, drag.view.key);
    if (!moved && square) this.onSquare(square);
  };
}
