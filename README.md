# Ember

One big button that puts your Windows PC into power-thrifty mode, with calm ambient animations behind it.

- **Download:** [Ember-Setup.exe](https://github.com/Gkende/ember-thrift/releases/latest/download/Ember-Setup.exe) · website in [`website/`](website)
- **Thrift mode** switches Windows to its built-in *Power saver* plan (restoring it from Windows' template if your PC hides it) and puts your previous plan back when you switch off. Optional laptop screen dimming.
- **Animations:** Embers, Aurora, Starfield, Pulse, Horizon, Still. Colour, speed and frame-rate settings. They calm down while Thrift is on and stop drawing whenever the window is hidden.
- **Multiple monitors:** *App only*, *Each screen* (its own scene per monitor), or *One scene* (a single animation laid across all monitors, lined up to their real arrangement).
- **Nothing in the background:** no tray icon, service or updater. Closing the window quits the app.
- **Privacy:** no network access, no analytics. *Settings → Privacy → Delete my data* restores your power plan, erases everything Ember stored and closes the app.

## Layout

| Path | What |
| --- | --- |
| `app/` | Electron desktop app (`npm start` to run, `npm run dist` to build the installer) |
| `app/src/power.js` | Power plan and brightness control through `powercfg` and WMI |
| `app/src/renderer/animations.js` | Time-based scenes, so a scene can be split across monitors |
| `website/` | Static download site, deployed on Vercel |

## Build

```powershell
cd app
npm install
npm start          # run it
npm run dist       # build app/dist/Ember-Setup.exe
```

If the build fails with an NSIS "could not open file" error, your folder path is too long for NSIS. Build from a shorter path such as `C:\src\ember`.

MIT licensed.
