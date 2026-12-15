# Chithram: free AI video studio for your computer

Chithram turns a topic or a script into a finished MP4 on your own computer. There are 11 styles: whiteboard lectures, cartoons, motion tutorials, paper collage, vintage 2D, stickman stories, stats shorts, data charts, 3D stories, UGC reels and regional news reels. Each video has narration, captions and a thumbnail.

It is a Windows desktop app (macOS and Linux are planned). It is free and open source (MIT). Nothing is uploaded: rendering happens on your machine.

**Use it from your AI.** Chithram is an MCP server, so Claude Desktop, Claude Code, Codex, Antigravity, Cursor, OpenCode, VS Code or any MCP app can use it. Your AI writes the script and Chithram makes the video. You don't need an API key in Chithram for that.

## Install

Download `Chithram-Setup-x.y.z-win-x64.exe` from the [Releases page](https://github.com/Nexa-Rupa/chithram/releases) and run it (Windows 10/11). It installs for your user only. The builds are not code-signed yet, so Windows SmartScreen may warn: choose **More info → Run anyway**.

macOS and Linux builds are planned. The code already supports them (`say` and `espeak-ng` basic voices, electron-builder targets), but they are not released or tested yet.

### First run: setup

On first launch Chithram opens **Setup**, which lists the free parts it downloads once, with their sizes, and installs them in one click (**Install recommended**):

| Part | Size | Needed for |
|---|---|---|
| Video engine (Remotion's Chrome Headless Shell) | about 110 MB | every video (required) |
| Natural English voices (Kokoro) | about 90 MB | the free natural voices |
| Caption timing, English (whisper.cpp) | about 150 MB | exact word-by-word captions |
| Caption timing, other languages | about 150 MB | captions for Hindi, Telugu, Tamil and other languages (optional) |

Remotion's renderer, FFmpeg and the Windows voices are already in the installer. If you skip setup, each part downloads automatically the first time a video needs it. You can open Setup again anytime from **Settings → This computer**.

## Connect your AI (MCP)

Open **Settings → Connect your AI** in the app. It has one-click **Add** buttons for these apps, each keeping a backup of the file it changes:

| App | File Chithram adds itself to |
|---|---|
| Claude Desktop | `%APPDATA%\Claude\claude_desktop_config.json` |
| Cursor | `~/.cursor/mcp.json` |
| Codex (CLI, IDE extension and app, with your ChatGPT plan) | `~/.codex/config.toml` |
| Antigravity (IDE and `agy` CLI) | `~/.gemini/config/mcp_config.json` |
| OpenCode | `~/.config/opencode/opencode.json` |

For Claude Code, VS Code (Copilot) and other apps, it shows a command or snippet to copy. Manual setup:

**Claude Code**

```
claude mcp add chithram --scope user -e ELECTRON_RUN_AS_NODE=1 -- "<path to Chithram.exe>" "<install folder>/resources/app/dist-electron/mcp.mjs"
```

**Claude Desktop, Cursor and other apps** (`claude_desktop_config.json`, `~/.cursor/mcp.json`, ...)

```json
{
  "mcpServers": {
    "chithram": {
      "command": "<path to the Chithram executable>",
      "args": ["<install folder>/resources/app/dist-electron/mcp.mjs"],
      "env": { "ELECTRON_RUN_AS_NODE": "1" }
    }
  }
}
```

Settings shows the exact paths for your computer. Apps that connect by URL can use `http://127.0.0.1:4400/mcp` while Chithram is open.

If the Chithram window is open, the MCP server uses it, and new videos show up there right away. Otherwise it starts Chithram in the background by itself.

### Tools your AI gets

| Tool | What it does |
|---|---|
| `list_styles`, `get_style_guide` | Styles, plus the writing rules and an example script for each one |
| `list_voices`, `list_avatars` | Basic voices on this computer; Sarvam, ElevenLabs and HeyGen voices and HeyGen avatars when keys are saved |
| `create_video`, `update_video` | Make or change a project from the AI's own script |
| `attach_scene_media` | Use audio or an avatar clip made elsewhere (a URL or a local file) for one scene |
| `render_video`, `get_video`, `list_videos` | Render on this computer and get the MP4 path |

Try asking your AI: *"Use Chithram to make a 45-second stats short about how much water a cow drinks, in Telugu."*

### HeyGen through your AI

If your AI app has the **HeyGen connector**, Chithram doesn't need a HeyGen key. Your AI makes each scene's narration or avatar video with HeyGen, then passes the links to `attach_scene_media`. Chithram adds the captions, motion graphics and overlays, and renders the video. Credits are charged by HeyGen to your own account.

## Keys (optional)

In **Settings**, you can add keys for services you already use. Each service bills you directly, and Chithram never charges anything.

- **Sarvam**: Indian voices (Bulbul) in 11 languages.
- **ElevenLabs**: your own voices and the community library, with word-timed captions.
- **HeyGen**: studio and library voices, plus avatars for UGC reels (avatar videos use HeyGen API credits). Not needed if your AI uses the HeyGen connector.

Keys are encrypted (AES-256-GCM) and stored only in your Chithram data folder.

## AI script writer (optional)

You only need this to make videos inside Chithram without an AI app. In **Settings → AI script writer**, choose one of these:

- **Use your plan:** an AI app that is already installed and signed in on this computer: **Codex** (ChatGPT plan), **Antigravity CLI** (Google account; it replaces Gemini CLI), **OpenCode** (any provider connected there, including free models), or **Grok Build** (formerly Cursor CLI). Chithram runs the app's own command line in an empty temporary folder. It never reads the app's sign-in tokens.
- **API key:** Claude, OpenAI, Google Gemini (has a free tier), OpenRouter, Groq or DeepSeek.
- **Free on this PC:** Ollama or LM Studio.

**Claude Pro or Max:** connect Claude Desktop or Claude Code over MCP instead. Anthropic doesn't allow other apps to use a Claude plan's login, so Chithram doesn't offer Claude Code as a script writer.

Without a writer, Chithram starts from a basic English template that you edit.

## Free voices and captions, no keys

- **Natural voices (Kokoro):** 16 natural English voices (US and UK) that run on your computer. The model (about 90 MB) downloads the first time you use one. They don't support Indian languages yet; use Sarvam for those.
- **Basic Windows voices:** the voices built into Windows (SAPI).
- **Exact caption timing (whisper.cpp):** if a voice doesn't give word timings (basic and natural voices, Sarvam, or audio your AI attached), Chithram listens to the audio on your computer and times every caption word. whisper.cpp and its model (about 150 MB) download on the first render. If you set `CHITHRAM_WHISPER=0`, captions use estimated timing instead.

Your data folder (projects, videos and keys) is:

`%APPDATA%\Chithram\data`

In the app, use **Help → Open data folder**.

Chithram only accepts connections from this computer (127.0.0.1, with a Host-header check).

## Licenses

- **Chithram** is MIT licensed: see [LICENSE](LICENSE).
- **Remotion**, the video engine Chithram uses, has its own license. It is free for individuals, non-profits and companies of up to 3 people. Larger companies need a Remotion company license: see [remotion.dev/license](https://www.remotion.dev/license). If you use Chithram at a company with 4 or more people, check this first.
- **Kokoro** (model and `kokoro-js`): Apache-2.0. **whisper.cpp**: MIT.
- **Voice and avatar services** follow their own terms.

## Develop

```
npm install
npm run dev          # web UI on http://localhost:5180, API on 127.0.0.1:4400 (no Electron)
npm run app:dev      # the desktop window, using your checkout
npm run mcp          # the stdio MCP server, from source
npm run typecheck
```

From a source checkout, the MCP command is: `node node_modules/tsx/dist/cli.mjs server/mcp-stdio.ts`. Settings shows the exact command.

Build installers with `npm run dist`. It builds for the current system. Pushing a `v*` tag makes GitHub Actions build the Windows installer and attach it to a draft release (`.github/workflows/release.yml`).

| Part | Where |
|---|---|
| Desktop shell | `electron/main.ts`: starts the local server, then opens the window |
| API, queue, MCP over HTTP | `server/index.ts`, `server/mcp.ts` |
| MCP over stdio | `server/mcp-stdio.ts` (bundled to `dist-electron/mcp.mjs`) |
| Script rules and checks | `server/script.ts` |
| Voices, avatars, imported media | `server/voices.ts`, `server/tts.ts`, `server/kokoro.ts`, `server/avatars.ts`, `server/media.ts` |
| Caption word timing | `server/whisper.ts` (whisper.cpp via `@remotion/install-whisper-cpp`) |
| Video engines (Remotion) | `render/`, one file per style |
| Web UI | `web/` (Vite + React) |

### Adding a style

1. Add an id to `StyleId`, `STYLES` and `STYLE_FIELDS` in `shared/types.ts`.
2. Write `render/<Style>.tsx`, which takes `VideoProps`, and add it in `render/Root.tsx`.
3. Add its writing rules to `STYLE_RULES` in `server/script.ts`. AI apps get them from `get_style_guide`.

Note: `npm run dev` restarts the API whenever a server file changes, and that stops any render in progress.
