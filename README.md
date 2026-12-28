# Tenhou stage

English | [中文](README.zh-CN.md)

A 1920 × 1080 OBS stage for streaming Tenhou, with a control panel that updates it live.
Needs Node.js 18 or newer. Nothing to install.

## Every stream

1. Double-click `start.bat` and keep its window open. The control panel opens in your browser.
2. When a game ends, click the tile for your place. Points, rank, statistics and the stage update.

## Set up OBS once

1. Add a **Browser** source: URL `http://localhost:4747/stage`, width `1920`, height `1080`.
2. Add a **Window Capture** of Tenhou and put it **below** the browser source in the list.
   Right-click it, Transform, Edit Transform: position `-223, 0`, bounding box type
   *Scale to inner bounds*, bounding box size `1920 × 1080`. The negative position is intended: it pushes
   the black area beside the Tenhou table off screen, and the stage covers the rest. Capture the whole
   16:9 Tenhou window without cropping.
3. Webcam, if you use one: turn on **Webcam space** in the control panel, put the camera
   below the browser source, position `1525, 847`, bounding box `371 × 209`.
4. To control it inside OBS: Docks, Custom Browser Docks, URL `http://localhost:4747/control`.

Switch between Starting, Live, Break and Ending in the control panel. If you would rather use
real OBS scenes, add `?scene=starting`, `live`, `break` or `ending` to the stage URL and that
source stays on that scene.

## Language

Chinese is the default. Choose **中文** or **English** under **画面内容** (On the stage). It changes the stage and the control panel
together, straight away. Your name, goal and message stay as you typed them.
All wording is in `public/i18n.js`. Tiles are drawn in
`public/tile.js`; the brush artwork is from FluffyStuff's riichi-mahjong-tiles (public domain).

## How the numbers work

- Before the first game, enter your rank, points and R under **Current rank and points**.
- Points use the table in the [Tenhou manual](https://tenhou.net/man/), including promotion and
  demotion. 4-player and 3-player ranks are kept apart, as on Tenhou.
- Change any earlier game and everything after it is recalculated. Type in **Points** to override
  the table for one game; clear it to go back.
- R is not calculated, because it depends on your opponents. Type the new value when you have it.
- **Undo** steps back through up to 50 changes, until the server is restarted.
- **Start a new day** clears the results, keeps your rank, and saves the old day to `data/history`.

If Tenhou changes its points, edit the tables at the top of `public/rules.js`.
Run the checks with `npm test`.

## Disclaimer

This project is for personal, non-commercial use only. The author does not consent to any commercial
use, including selling it or using it in a paid product or service.

Using it on your own stream is allowed, even if the stream earns money from ads, donations or subscriptions.

The tile artwork is not covered by this restriction, because it is in the public domain.
