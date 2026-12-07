# RAJYAM — Royal Battle Chess

A browser chess game. You play the white court: six custom characters on a gold and marble board. The computer plays a polished obsidian set. The rules are standard chess. Stockfish, in a Web Worker, is the opponent.

![RAJYAM demo. Home screen, a match, then the gallery: the rook captures and the bishop is taken.](demo/rajyam-demo.webp)

The picture above is the same 40-second walkthrough, saved as an animated WebP so it plays inside this page. WebP cannot carry the voice track. [rajyam-linkedin.mp4](demo/rajyam-linkedin.mp4) is the LinkedIn file, with the match-start, rook-capture, and bishop voices.

## Host on Vercel

1. Push this folder to a Git repository.
2. In Vercel, choose **Add New Project** and import that repository.
3. Leave the framework as **Vite**. The build command is `npm run build` and the output is `dist`. `vercel.json` already sets both.
4. Do not add environment variables. The game has no server and no database.
5. Deploy. Vercel runs the build, which copies Stockfish into the site and prepares the character textures from `images/`.

The live site is a single page. Open the deployment URL and choose **Play against the court**.

## Run it locally

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173

```bash
npm test
npm run build
npm run preview
```

`npm run build` typechecks, prepares the character textures, copies the Stockfish worker, and writes `dist/`.

## What you are shipping

White’s portraits are personal artwork in `images/`. The originals are kept. The build makes the smaller textures. Get permission before you publish those faces.

Black is an original obsidian set drawn for this game. Character lines live in the `audio/` folder and play when a white piece captures or is captured. `game_start.mp3` plays when a match starts.

Stockfish 19 is **GPLv3**, through the [stockfish.js](https://github.com/nmrugg/stockfish.js) lite-single build. A public build must follow that license and be able to point at the source:

- https://github.com/official-stockfish/Stockfish
- https://github.com/nmrugg/stockfish.js

`public/engine/LICENSE.txt` is copied in during the build. The difficulty names are Beginner through Master. They are not Elo ratings.
