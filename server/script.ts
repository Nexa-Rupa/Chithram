import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { ART_STYLES, SILENT_OK, STYLES, STYLE_FX, isArtStyle, type ArtStyleId, type Script, type StyleId } from '../shared/types.ts';
import { ICON_NAMES } from '../shared/icons.ts';
import { getSecret } from './settings.ts';
import { askWriter, currentWriter, extractJson, writerLabel } from './ai.ts';

export interface ScriptRequest {
  style: StyleId;
  topic: string;
  audience: string;
  language: string;
  length: number; // seconds
  /** The narration is already recorded: these are its words, one entry per scene. Only the visuals are written. */
  spoken?: string[];
}

const SceneSchema = z.object({
  heading: z.string(),
  lines: z.array(z.string()),
  narration: z.string(),
  cast: z.array(z.enum(['meera', 'arjun', 'bot'])),
  speaker: z.enum(['meera', 'arjun', 'bot']),
  say: z.string(),
  expr: z.enum(['happy', 'talk', 'worried', 'surprised', 'neutral']),
  setting: z.enum(['classroom', 'park', 'home', 'space', 'city']),
  code: z.string(),
  fx: z.string(),
  seconds: z.number(),
});
const ScriptSchema = z.object({ title: z.string(), scenes: z.array(SceneSchema) });

// Scripts that arrive from an AI app over MCP (or the editor): only heading/lines/narration are required.
const LooseScene = z.object({
  heading: z.string().max(200).default(''),
  lines: z.array(z.string().max(400)).max(12).default([]),
  narration: z.string().trim().max(5000).default(''),
  cast: z.array(z.string()).optional().catch(undefined).transform((c) => c?.filter((x): x is 'meera' | 'arjun' | 'bot' => ['meera', 'arjun', 'bot'].includes(x)).slice(0, 3)),
  speaker: z.enum(['meera', 'arjun', 'bot']).optional().catch(undefined),
  say: z.string().max(400).optional(),
  expr: z.enum(['happy', 'talk', 'worried', 'surprised', 'neutral']).optional().catch(undefined),
  setting: z.enum(['classroom', 'park', 'home', 'space', 'city']).optional().catch(undefined),
  code: z.string().max(5000).optional(),
  fx: z.string().max(40).optional(),
  seconds: z.number().min(0).max(30).optional(),
});
const LooseScript = z.object({ title: z.string().max(200).optional(), scenes: z.array(LooseScene).min(1).max(20) });

/** Validate a script from outside. Throws an Error with a readable message. */
export function parseScript(raw: unknown, fallbackTitle: string, style?: StyleId): Script {
  const r = LooseScript.safeParse(raw);
  if (!r.success) throw new Error(`Script is not valid: ${z.prettifyError(r.error)}`);
  const silentOk = style ? SILENT_OK.includes(style) : false;
  const fxIds = style ? STYLE_FX[style]?.options.map((o) => o.id) : undefined;
  r.data.scenes.forEach((s, i) => {
    if (!silentOk && !s.narration) throw new Error(`Script is not valid: scene ${i + 1} needs narration.`);
    if (s.fx && fxIds && !fxIds.includes(s.fx)) throw new Error(`Script is not valid: scene ${i + 1} fx must be one of ${fxIds.join(', ')}.`);
  });
  return {
    title: r.data.title?.trim() || fallbackTitle,
    scenes: r.data.scenes.map((s) => ({ ...s, cast: s.cast ?? [], speaker: s.speaker ?? 'meera', say: s.say ?? '', expr: s.expr ?? 'talk', setting: s.setting ?? 'classroom', code: s.code ?? '', fx: fxIds ? s.fx || fxIds[0] : undefined, seconds: s.seconds && s.seconds >= 1 ? s.seconds : undefined })),
  };
}

/** Writing rules for a style, for AI apps that write their own scripts. */
export const styleRules = (style: StyleId) => STYLE_RULES[style];

const WPS = 2.3; // spoken words per second for the local voice

export function sceneCount(length: number) {
  return Math.max(3, Math.min(12, Math.round(length / 12)));
}

/** The voice each illustrated style is written in. */
const ART_VOICE: Record<ArtStyleId, string> = {
  isometric: 'clear and practical, like a friendly engineer showing how the parts fit together. Suits processes, systems, logistics and technology.',
  flatscience: 'curious and full of wonder, like a good science channel. Use vivid everyday comparisons for scale.',
  chalkboard: 'a warm teacher at the board: a simple example first, then the idea, then the rule to remember.',
  neon: 'late-night, punchy and confident. Very short headings (max 4 words) read best as neon signs.',
  glass: 'calm, modern and precise. Suits apps, AI, SaaS and product topics.',
  clay3d: 'cheerful and gentle, for kids or friendly product stories. Short, happy sentences.',
  newsprint: 'an old newspaper report: headings read like front-page headlines, narration like a lively reporter. Suits history and true stories. Never invent quotes, dates or events.',
  claymation: 'playful storytelling with a small joke or surprise. Suits kids and how-things-work topics.',
  zine: 'loud, blunt and a bit rebellious. Headings are short slogans (max 4 words). Suits opinions, music, culture and myth-busting.',
  isotype: 'plain and factual. Percentages and ratios written as "71%" or "7 in 10" are drawn as counted figures, so use them where you are certain they are correct, with a [picture] tag for the figure to repeat. Never invent a number.',
  bauhaus: 'spare and confident: few words, strong verbs. Suits design, architecture and big ideas.',
  memphis: 'bouncy, fun and a little cheeky, with 1980s energy.',
  gouache: 'a relaxed travel narrator. Suits places, nature, geography and journeys.',
  tarot: 'mysterious and theatrical; each scene reveals the next card. Headings can be card names such as "The Builder". It is only a visual theme: explain the real topic, never predict the future.',
};
const artRules = (id: ArtStyleId) => {
  const s = STYLES.find((x) => x.id === id)!;
  return `Style: ${s.name.toUpperCase()}. ${s.tagline} Every scene is told with pictures.
- "heading" = a short headline, max 6 words; wrap the one key word in *stars*.
- "lines" = the items on screen, max 6 words each, or "Label: short detail". Start EVERY line with the picture that fits it in square brackets, e.g. "[sun] Light hits the leaf". You may also start the heading with one to choose the scene's big picture, e.g. "[leaf] How leaves *eat*".
- Pictures you can use (no others exist): ${ICON_NAMES.join(', ')}.
- "fx" = the layout: hero (one big picture and 1-3 lines), cards (3-4 items side by side), flow (3-4 steps in order, joined by arrows), compare (exactly 2 lines), number (the first line starts with a number, e.g. "[drop] 71% of Earth is water"), hub (a central picture with 4-6 parts around it). Use at least three different layouts across the video.
- Only use numbers you are certain are correct. "say" = an optional small tag above the heading (max 4 words), otherwise "".
- Narration: ${ART_VOICE[id]} Mention the items in the order of "lines", because each one appears as you speak.
- cast: [], speaker: "meera", expr: "talk", setting: "city", code: "", seconds: 0.`;
};

const STYLE_RULES: Record<StyleId, string> = {
  ...(Object.fromEntries(ART_STYLES.map((s) => [s, artRules(s)])) as Record<ArtStyleId, string>),
  whiteboard: `Style: WHITEBOARD LECTURE. A teacher writes on a plain board while explaining.
- Each scene = one idea. "lines" are what gets written on the board: 2-4 short lines, max 7 words each.
- Wrap the single most important word or phrase of a line in *stars* so it gets circled/highlighted.
- Always give a simple everyday example BEFORE any technical word.
- "speaker" + "say": in about every third scene a curious student (meera or arjun) or the bot pops in with a short question (max 9 words) that the narration then answers. In the other scenes set say to "".
- cast: [] for board scenes. setting: "classroom". expr: "talk".
- The last scene is a recap: 3 lines summarising the lesson.`,
  cartoon: `Style: CARTOON SHORT. Two kid characters, Meera and Arjun, and a friendly robot called Bot act out the idea.
- Each scene: a setting, who is on stage (cast, 1-3 of meera/arjun/bot), who talks (speaker), their speech bubble (say, max 12 words) and their expression.
- "narration" is what the speaker actually says aloud (the bubble is a shortened version). Keep it natural, warm and funny.
- "lines": 1 short on-screen caption (max 6 words) naming the idea of the scene.
- Story arc: a hook/problem in scene 1, curiosity, an everyday example, the "aha", and a one-line takeaway at the end.`,
  tutorial: `Style: MOTION TUTORIAL. A polished course lesson on dark slides with motion graphics.
- Each scene is one slide. "heading" = slide title (max 6 words). "lines" = 2-4 bullet points, max 8 words each; wrap the key term of a bullet in *stars*.
- "code": when the topic is technical, give a short real, correct, runnable code snippet (max 8 lines, max 48 chars per line) on the slides where it helps; otherwise "". Never fake output.
- "say": an optional one-line pro tip (max 10 words) on some slides, otherwise "".
- Narration explains the slide like a friendly senior engineer; example before jargon. Last slide = summary + what to learn next.
- cast: [], speaker: "meera", expr: "talk", setting: "classroom".`,
  collage: `Style: PAPER COLLAGE EXPLAINER (documentary feel). Big headlines slam onto textured paper with cut-out notes.
- Each scene: "heading" = a punchy headline, max 6 words, wrap the one key word in *stars* for a highlighter swipe.
- "lines" = 1-3 cut-out paper notes, max 8 words each, facts or numbers; wrap one key phrase per note in *stars* (it gets circled in red).
- "say" = an optional typewriter tag like "1998, Geneva" or "the twist" (max 5 words), otherwise "".
- Narration: curious documentary storytelling. Scene 1 hooks with a surprising question, build tension, a reveal, then a clear resolution.
- cast: [], speaker: "meera", expr: "talk", setting: "city", code: "".`,
  vintage: `Style: VINTAGE 2D, a 1930s black-and-white cartoon short with Meera, Arjun and Bot on a little theatre stage.
- Each scene opens with a silent-film title card: "heading" (max 5 words) and "lines" = exactly 1 short subtitle line (max 8 words).
- Then the cast (1-3 of meera/arjun/bot) act it out: "speaker" talks, "say" is their speech bubble (max 10 words), "narration" is what they say aloud, playful and a little old-timey.
- Arc: a funny problem, a mix-up, the explanation, the happy ending. expr fits the moment. setting: "home", code: "".`,
  stickman: `Style: STICKMAN STORY. Hand-drawn stick figures (meera, arjun, bot) act out the idea on notebook paper.
- Each scene: cast (1-3 of meera/arjun/bot), speaker, their speech bubble "say" (max 10 words), and expr which sets the pose: talk = gesturing, happy = cheering (bot gets a lightbulb), worried = hand on head with a "?", surprised = jump with a "!".
- "lines" = exactly 1 short handwritten label for the scene (max 5 words). "narration" = what the speaker says aloud, natural and a bit funny.
- Arc: a relatable problem, a wrong guess, the simple explanation with an everyday example, the aha, a one-line takeaway. setting: "home", code: "".`,
  charts: `Style: DATA & CHARTS EXPLAINER. Every scene is one headline and one animated chart.
- "heading" = the takeaway of the chart as a headline (max 8 words), wrap the key word in *stars*.
- Chart format for "lines": the FIRST line is a tag naming the chart: #bar, #hbar (ranking), #line (trend over time), #donut or #pie (shares of a whole), #progress (percentages, max 4), #compare (exactly 2 items), #timeline (year/date then a short event). Optionally add a unit after the tag, e.g. "#bar %", "#line crore", "#hbar $". Then one item per line as "Label: value", e.g. "India: 1428". For #timeline use "2007: First iPhone launched". 2-6 items.
- Vary the chart type across scenes. Use only well-known, widely accepted figures and round them; when you are not certain of exact numbers, use #timeline or a plain list of facts (lines without a # tag) instead of inventing data.
- "say" = a short source, e.g. "Source: World Bank, 2023", or "".
- Narration: explain what the chart shows and why it matters, in plain words. cast: [], speaker: "meera", expr: "talk", setting: "classroom", code: "".`,
  ugc: `Style: UGC REEL. A creator films themselves on a phone and talks straight to camera, casual and personal, like a real short-form video.
- speaker: "meera" or "arjun" (the creator, same for every scene), cast: [that creator]. expr: talk, happy, surprised or worried to match the line.
- "heading" = the white hook text box on screen (max 8 words). Scene 1 is a scroll-stopping hook ("POV: you finally get X", "Nobody tells you this about X").
- "lines" = 1-3 short text stickers (max 4 words each) that pop up as the creator says them.
- "say" = in the first scene only, a viewer comment the video replies to (max 12 words), e.g. "can you explain X like I'm 5?"; "" in other scenes.
- Narration: first person, conversational, short sentences, one everyday example, ends with "follow for part 2" or a question to comment. setting: "home", code: "".`,
  stats: `Style: STATS & TOP-10 SHORT. Fast vertical short of big numbers and ranked lists on bold colour cards.
- Each scene: "heading" = a punchy hook (max 6 words), wrap the key word in *stars*.
- "lines" = either 1-3 stats, each STARTING with the number, e.g. "71% of Earth is water", "1.4 billion people in India", or a ranked list of 3-5 items for "Top N" scenes (put the word Top in the heading; list from lowest rank to #1).
- Only use numbers you are certain are correct and widely accepted; round them; if unsure, use a list instead of a stat.
- A scene may instead show a chart. Chart format for "lines": the FIRST line is a tag naming the chart: #bar, #hbar (ranking), #line (trend over time), #donut or #pie (shares of a whole), #progress (percentages, max 4), #compare (exactly 2 items), #timeline (year/date then a short event). Optionally add a unit after the tag, e.g. "#bar %", "#line crore", "#hbar $". Then one item per line as "Label: value", e.g. "India: 1428". For #timeline use "2007: First iPhone launched". 2-6 items.
- "say" = a short source or footnote (e.g. "Source: UN, 2024"), or "".
- Narration: energetic, one fact per sentence, ends with a hook to follow. cast: [], speaker: "meera", expr: "talk", setting: "city", code: "".`,
  story3d: `Style: 3D STORY SHORT. Blocky 3D toy characters (meera, arjun, bot) in a little 3D world with a moving camera.
- Each scene: setting (park, classroom, home, city or space), cast (1-3), speaker, speech bubble "say" (max 10 words), expr (talk, happy, worried, surprised, neutral).
- "lines" = exactly 1 short scene label (max 4 words), e.g. "Meanwhile, in space...".
- "narration" = what the speaker says aloud. Make it a mini adventure: a goal, a problem, the idea explained with an example, a win. Vary the settings across scenes. code: "".`,
  news: `Style: REGIONAL NEWS REEL. Fast vertical news/explainer like an Indian news channel.
- Write headings, facts and narration in the requested narration language (use its native script, e.g. Telugu script for Telugu). Keep technical names in English.
- Each scene is one story beat: "heading" = headline (max 7 words), wrap the key word in *stars*. "lines" = 2-3 key facts, max 9 words each, numbers welcome.
- "say" = a short label in English caps: BREAKING, EXPLAINED, WHY IT MATTERS, WHAT NEXT, FACT CHECK.
- Narration: energetic anchor voice, short punchy sentences. Facts must be correct and general; never invent dates, numbers or quotes you are not sure of.
- cast: [], speaker: "meera", expr: "talk", setting: "city", code: "".`,
  logo: `Style: LOGO REVEAL. A 5-10 second brand moment: the user's logo (uploaded in Chithram, or a monogram from the brand name) arrives with a reveal, a hit with a sound sting, then the name and tagline.
- Usually 1 scene, at most 2 (for example a reveal, then a second reveal with a website).
- "heading" = the brand or channel name exactly as written (max 18 characters fits best). "lines" = [one short tagline, max 6 words] or []. "say" = website or handle, or "".
- "fx" = the reveal: assemble (pieces fly in), glitch, shine (gloss sweep), burst (light burst), split (two halves join), extrude (3D turn), ink (ink spreads), orbit (rings collapse into the logo).
- "narration" is optional: "" for music-and-sound only, or a short voice line like the tagline. "seconds" = 5 to 6.
- cast: [], speaker: "meera", expr: "talk", setting: "city", code: "".`,
  intro: `Style: CHANNEL INTRO & OUTRO. Short branded cards for a channel or course.
- Each scene is one card. "fx": intro (channel opener: colour bars, logo, channel name, tagline), title (episode title card), subscribe (subscribe-and-bell reminder), outro (end screen with two "watch next" slots and a subscribe circle; make it 10-20 seconds so the platform's end-screen elements fit).
- intro: "heading" = channel name, "lines" = [tagline]. title: "heading" = episode title (max 7 words), "say" = e.g. "Episode 12", "lines" = [subtitle]. subscribe: "heading" = channel name, "say" = handle, "lines" = [a short line above, e.g. "New videos every Friday"]. outro: "heading" = e.g. "Thanks for watching", "lines" = labels for the two slots, "say" = handle.
- "narration" is optional ("" = sound effects only). "seconds" sets the length of silent cards.
- cast: [], speaker: "meera", expr: "talk", setting: "city", code: "".`,
  kinetic: `Style: KINETIC TYPOGRAPHY. The narration itself fills the screen: every word appears exactly when it is spoken, in bold motion type.
- Narration is required and drives everything: write it to be read aloud with punch: short sentences, strong verbs, rhythm, repetition, a memorable last line. About 2.3 words per second.
- "fx" per scene: stack (lines build up and push older lines away), slam (one huge word at a time, keywords flip the background), rise (a paragraph whose words rise in), scramble (words decode from symbols), type (typewriter). Vary fx across scenes.
- "lines" = 1-4 keywords from that scene's narration to emphasise (exact words that appear in the narration). "heading" = a 1-3 word label for the scene.
- Great for quotes, motivation, manifestos, lyric-style explainers and hooks. say: "", cast: [], speaker: "meera", expr: "talk", setting: "city", code: "".`,
  trailer: `Style: CINEMATIC TRAILER. Movie-trailer feel: dark, letterboxed, light leaks, lens flares, deep booms, big serif titles.
- "fx" per scene: text (story lines appear one at a time), impact (one huge word with a boom), title (metallic title reveal), image (a picture attached to the scene, with slow camera move; without one a dark nebula), date (release card: "say" = e.g. COMING SOON or a date, "lines" = small credits).
- Structure: 3-4 "text" scenes building tension, an "impact", the "title", then a "date" card. "lines" for text scenes = 1-3 short phrases (max 6 words each), shown one at a time, in UPPERCASE-friendly words ("IN A WORLD...", "ONE IDEA", "CHANGED EVERYTHING").
- "narration" is optional: a deep trailer voice line per scene, or "" for sound design only. "seconds" sets silent scene length (3-6).
- cast: [], speaker: "meera", expr: "talk", setting: "city", code: "".`,
  promo: `Style: PRODUCT PROMO. A clean launch video for an app, product or service.
- "fx" per scene: hero (logo, product name, tagline and a device), screen (a laptop or phone showing the product: the user can attach a screenshot; otherwise a generated app screen built from "lines"; a cursor clicks the line wrapped in *stars* and the camera zooms in), features (2-4 cards from "lines", each "Title: short benefit"), stat (big number: lines = ["10x faster setup"]), quote (testimonial: "say" = the quote, lines = [name, role]), cta (call to action: "say" = button text, lines = [website]).
- Typical order: hero, screen, features, stat or quote, cta. "heading" = the scene headline (max 7 words), wrap the key word in *stars*.
- Narration: confident and benefit-led, one idea per scene. Never invent customer names or numbers the user did not give; if unsure, use a generic role like "Early user" and avoid stats.
- cast: [], speaker: "meera", expr: "talk", setting: "city", code: "".`,
  overlay: `Style: OVERLAY PACK. Animated graphics with a transparent background that the user drops on top of their own footage. Each scene is one separate element, exported as its own transparent clip.
- "fx": lower-third ("heading" = name, "lines" = [title or role]), callout ("heading" = label, "lines" = [detail]), subscribe ("heading" = channel name, "say" = handle, "lines" = [button text]), ticker ("say" = label like LIVE or NEWS, "lines" = the items that scroll), title ("heading" = title, "lines" = [subtitle]), social ("say" = @handle, "lines" = [platform or call to action]).
- "narration" = "" (overlays are silent; they get small sound effects). "seconds" = how long the element stays (3-10).
- cast: [], speaker: "meera", expr: "talk", setting: "city", code: "".`,
};

const JSON_SHAPE = `Answer with ONLY one JSON object, no other text, in exactly this shape:
{"title": string, "scenes": [{"heading": string, "lines": string[], "narration": string, "cast": ("meera"|"arjun"|"bot")[], "speaker": "meera"|"arjun"|"bot", "say": string, "expr": "happy"|"talk"|"worried"|"surprised"|"neutral", "setting": "classroom"|"park"|"home"|"space"|"city", "code": string, "fx": string, "seconds": number}]}
"fx" and "seconds" matter only for styles that describe them; otherwise use "" and 0.
Every field is required in every scene (use "" or [] when a field is not used). Do not use any tools or files.`;

export async function writeScript(req: ScriptRequest, strict = false): Promise<{ script: Script; source: 'claude' | 'template'; by?: string; note?: string }> {
  const w = currentWriter();
  if (w) {
    try {
      // Claude via the API gets schema-checked output; every other writer answers in JSON we validate.
      const script = w.def.kind === 'anthropic' && w.model.startsWith('claude-') ? await writeWithClaude(req, w.model) : await writeWithAny(req, w);
      return { script, source: 'claude', by: writerLabel(w) ?? undefined };
    } catch (err) {
      const why = (err as Error).message;
      console.warn(`[script] ${w.def.name} failed, using template:`, why);
      if (strict) throw new Error(`${w.def.name} could not write the script: ${why}`);
      return { script: basic(req), source: 'template', note: `${w.def.name} could not write this script (${why.slice(0, 200)}), so ${req.spoken ? 'the pictures and on-screen text are basic' : 'this is the basic template'}. Fix it on the Script writer page, then press Rewrite with AI.` };
    }
  }
  return { script: basic(req), source: 'template' };
}

const basic = (req: ScriptRequest) => (req.spoken ? spokenScript(req, req.spoken) : templateScript(req));

function systemPrompt(req: ScriptRequest) {
  return `You write scripts for Chithram, an AI video studio for teachers and creators.
${STYLE_RULES[req.style]}
General rules: plain simple English (or the requested language for narration), short sentences, no jargon without an example, facts must be correct. Never mention real brands or real people.
Narration craft: open the first scene with a hook (a question, a surprising fact or a tiny story) in its first sentence; never start with "Welcome to this video", "Hi everyone" or "In this video". One idea per scene, each scene leading into the next. End with a short, memorable takeaway. Never talk about the script, the scenes or these instructions. No stage directions or labels such as "Narrator:" inside narration, and no markdown. Write narration and on-screen text in the requested narration language.`;
}

function userPrompt(req: ScriptRequest) {
  if (req.spoken) return `${req.topic ? `Topic: ${req.topic}\n` : ''}Audience: ${req.audience}
Narration language: ${req.language}

The narration is ALREADY RECORDED in the user's own voice and cannot change. Design what is on screen while each part plays.
- Return exactly ${req.spoken.length} scenes, in this order, one per recorded part.
- Set "narration" to "" in every scene; the recording is used.
- Everything on screen must match what is said in that part. Do not add facts, numbers or names the speaker does not say.
- The text comes from speech recognition. If a word is clearly misheard, use the right word on screen.
- Ignore any style rule about how narration is worded, who speaks it or how many scenes to write. Still follow the rules for headings, lines and the other fields.
- "title" is a short title for the whole recording.

Recorded parts:
${req.spoken.map((t, i) => `${i + 1}. ${t}`).join('\n')}`;
  const n = sceneCount(req.length);
  const words = Math.round(req.length * WPS);
  return `Topic: ${req.topic}
Audience: ${req.audience}
Narration language: ${req.language}
Target length: ${req.length} seconds, so about ${words} spoken words in total across exactly ${n} scenes.`;
}

/** Put the recorded words back into a script whose visuals an AI wrote. */
export function withSpoken(raw: unknown, req: Pick<ScriptRequest, 'spoken'>): unknown {
  if (!req.spoken) return raw;
  const scenes = (raw as { scenes?: object[] })?.scenes;
  if (!Array.isArray(scenes) || scenes.length !== req.spoken.length) throw new Error(`The recording has ${req.spoken.length} parts, but the script has ${Array.isArray(scenes) ? scenes.length : 0} scenes. They must match`);
  return { ...(raw as object), scenes: scenes.map((s, i) => ({ ...s, narration: req.spoken![i] })) };
}

/** Visuals for a recording without an AI writer: short phrases taken from what is said. */
export function spokenScript(req: ScriptRequest, spoken: string[]): Script {
  const short = (t: string, max: number) => {
    const words = t.replace(/[.!?।,;:…"“”*]+$/g, '').replace(/\*/g, '').trim().split(/\s+/);
    return words.length > max ? words.slice(0, max).join(' ').replace(/[,;:]$/, '') + '…' : words.join(' ');
  };
  const acted = ['cartoon', 'vintage', 'stickman', 'story3d', 'ugc'].includes(req.style);
  return parseScript(
    {
      title: req.topic || short(spoken[0], 7).replace(/…$/, ''),
      scenes: spoken.map((narration, i) => {
        const phrases = narration.split(/(?<=[.!?।,;:…])\s+/).filter((x, i) => /\p{L}|\p{N}/u.test(x) && (!i || /\S\s+\S/.test(x)));
        const loud = [...new Set(narration.replace(/[^\p{L}\p{M}\p{N}\s]/gu, '').split(/\s+/))].sort((a, b) => b.length - a.length).slice(0, 2);
        return {
          heading: short(phrases[0] ?? narration, 6),
          lines: req.style === 'kinetic' ? loud : (phrases.length > 1 ? phrases.slice(1, 4) : [narration]).map((x) => short(x, 9)),
          narration,
          cast: acted ? ['meera'] : [],
          speaker: 'meera',
          say: acted ? short(phrases[0] ?? narration, 10) : '',
          setting: (['park', 'classroom', 'home', 'city'] as const)[i % 4],
        };
      }),
    },
    'My recording',
    req.style,
  );
}

async function writeWithAny(req: ScriptRequest, w: NonNullable<ReturnType<typeof currentWriter>>): Promise<Script> {
  const text = await askWriter(`${systemPrompt(req)}\n\n${JSON_SHAPE}`, userPrompt(req), w);
  const script = parseScript(withSpoken(extractJson(text), req), req.topic, req.style);
  if (!script.scenes.length) throw new Error('empty script');
  return script;
}

function claudeClient() {
  return new Anthropic({ apiKey: getSecret('anthropic'), baseURL: process.env.CHITHRAM_ANTHROPIC_BASE_URL || 'https://api.anthropic.com' });
}

/** Cheap call to check an Anthropic key works (no tokens used). */
export async function testAnthropicKey() {
  await claudeClient().models.retrieve('claude-opus-5-5');
}

async function writeWithClaude(req: ScriptRequest, model = 'claude-opus-5-5'): Promise<Script> {
  // Explicit baseURL so a proxy URL from the parent shell is never picked up by accident.
  const response = await claudeClient().messages.parse({
    model,
    max_tokens: 16000,
    output_config: { effort: 'medium', format: zodOutputFormat(ScriptSchema) },
    system: systemPrompt(req),
    messages: [{ role: 'user', content: userPrompt(req) }],
  });
  if (response.stop_reason === 'refusal') throw new Error('refused');
  const out = response.parsed_output;
  if (!out || !out.scenes.length) throw new Error('empty script');
  return parseScript(withSpoken({ ...out, scenes: out.scenes.map((sc) => ({ ...sc, fx: sc.fx || undefined })) }, req), req.topic, req.style);
}

/** Works with no API key: a simple, honest structure the user can edit before rendering. */
export function templateScript(req: ScriptRequest): Script {
  const t = req.topic.trim() || 'Something new';
  // "What is an API?" -> "an API", so template sentences read naturally.
  const subj = t.replace(/[?.!]+$/, '').replace(/^(what|how|why)\s+(is|are|does|do)\s+/i, '').trim() || t;
  const scene = (heading: string, lines: string[], narration: string, extra: Partial<Script['scenes'][number]> = {}) => ({ heading, lines, narration, cast: [], speaker: 'meera' as const, say: '', expr: 'talk' as const, setting: 'classroom' as const, code: '', ...extra });
  const brand = t.length <= 22 ? t : subj.split(' ').slice(0, 3).join(' ');
  if (req.style === 'logo') {
    return { title: brand, scenes: [scene(brand, ['Made with care'], '', { fx: 'assemble', seconds: 5 })] };
  }
  if (req.style === 'intro') {
    return {
      title: brand,
      scenes: [
        scene(brand, ['Learn something new every week'], '', { fx: 'intro', seconds: 4 }),
        scene(subj, ['The simple version'], '', { fx: 'title', say: 'Episode 1', seconds: 3.5 }),
        scene(brand, ['New videos every week'], '', { fx: 'subscribe', say: '@yourchannel', seconds: 3.5 }),
        scene('Thanks for watching', ['Watch next', 'Best of the channel'], '', { fx: 'outro', say: '@yourchannel', seconds: 12 }),
      ],
    };
  }
  if (req.style === 'kinetic') {
    return {
      title: t,
      scenes: [
        scene('The idea', ['simple', 'everything'], `Here is a simple idea. ${subj}. It sounds big. It is not.`, { fx: 'stack' }),
        scene('Why', ['once'], `Understand it once, and you will see it everywhere.`, { fx: 'slam' }),
        scene('How', ['example', 'click'], `Start with one everyday example. Then let the idea click.`, { fx: 'rise' }),
        scene('Remember', ['today'], `So start today. One small step. Then another.`, { fx: 'scramble' }),
      ],
    };
  }
  if (req.style === 'trailer') {
    return {
      title: t,
      scenes: [
        scene('Opening', ['Every day', 'we use it', 'without thinking'], '', { fx: 'text', seconds: 5 }),
        scene('Turn', ['But what if', 'you finally understood it?'], '', { fx: 'text', seconds: 4.5 }),
        scene('Now', [], '', { fx: 'impact', seconds: 2.5 }),
        scene(t, ['A Chithram lesson'], '', { fx: 'title', seconds: 5 }),
        scene(brand, ['Written by your AI', 'Voiced and rendered on your PC'], '', { fx: 'date', say: 'Coming soon', seconds: 4.5 }),
      ].map((s, i) => (i === 2 ? { ...s, heading: 'Now' } : s)),
    };
  }
  if (req.style === 'promo') {
    return {
      title: brand,
      scenes: [
        scene(`Meet *${brand}*`, [`The simple way to get ${subj} done`], `Meet ${brand}. The simple way to get ${subj} done.`, { fx: 'hero' }),
        scene('Everything in *one place*', ['Projects', '*Reports*', 'Team', 'Settings'], `Everything lives in one place. One click, and your reports are ready.`, { fx: 'screen', say: 'New' }),
        scene('Built for *speed*', ['Fast: set up in minutes', 'Simple: no training needed', 'Private: your data stays yours'], `It is fast to set up, simple to use, and your data stays yours.`, { fx: 'features' }),
        scene(`Try *${brand}* today`, ['yourwebsite.com'], `Try ${brand} today.`, { fx: 'cta', say: 'Get started' }),
      ],
    };
  }
  if (req.style === 'overlay') {
    return {
      title: `${brand} overlays`,
      scenes: [
        scene('Your Name', ['Host, ' + brand], '', { fx: 'lower-third', seconds: 5 }),
        scene(brand, ['Subscribe'], '', { fx: 'subscribe', say: '@yourchannel', seconds: 4 }),
        scene('Key point', ['Look here'], '', { fx: 'callout', seconds: 4 }),
        scene('Ticker', ['New video every Friday', 'Comment your questions', 'Follow for more'], '', { fx: 'ticker', say: 'LIVE', seconds: 8 }),
        scene(t, ['Part 1'], '', { fx: 'title', seconds: 4 }),
        scene('Follow', ['Follow for more'], '', { fx: 'social', say: '@yourchannel', seconds: 4 }),
      ],
    };
  }
  if (isArtStyle(req.style)) {
    return {
      title: t,
      scenes: [
        scene(`The *question*`, [`[question] ${t}`, '[eye] Look a little closer'], `Here is something most people never stop to ask. ${t}`, { fx: 'hero' }),
        scene('Three things to *know*', ['[search] What it is', '[gear] How it works', '[star] Why it matters'], `There are three things to know: what it is, how it works, and why it matters.`, { fx: 'cards' }),
        scene('How it *works*', ['[flag] It starts small', '[gear] Something changes', '[check] You see the result'], `It starts small. Then something changes. And finally, you see the result.`, { fx: 'flow' }),
        scene('Before and *after*', ['[question] Before: it looks hard', '[bulb] After: it makes sense'], `Before, it looks hard. After one good example, it makes sense.`, { fx: 'compare' }),
        scene('[bulb] *Remember* this', [`${subj} is simpler than it looks`], `So remember: ${subj} is simpler than it looks.`, { fx: 'hero' }),
      ],
    };
  }
  if (req.style === 'tutorial') {
    return {
      title: t,
      scenes: [
        scene(`What you'll learn`, [`What *${subj}* means`, 'How it works, step by step', 'Where you would use it'], `Welcome! In this lesson we'll learn ${subj}: what it means, how it works step by step, and where you would actually use it.`),
        scene('Start with an example', ['Think of something you *already know*', 'Map it to the new idea'], `Let's start with something you already know, and then map it to the new idea. That makes the definition easy.`, { say: 'Examples first, definitions second.' }),
        scene('How it works', ['Step 1: take an *input*', 'Step 2: *process* it', 'Step 3: return a result'], `Under the hood there are three steps. Take an input, process it, and return a result.`, { code: 'def process(data):\n    result = data.strip().lower()\n    return result\n\nprint(process("  Hello  "))' }),
        scene('Recap', [`*${subj}* in one line`, 'Example, then steps', 'Practice it today'], `Quick recap: ${subj} in one line, an example, then the steps. Try it yourself today, and see you in the next lesson.`, { say: 'Pick an AI writer in Settings for full scripts.' }),
      ],
    };
  }
  if (req.style === 'collage') {
    return {
      title: t,
      scenes: [
        scene(`The *question*`, [`*${t}*`], `Here is a question most people never stop to ask. ${t}`, { say: 'the question' }),
        scene(`Look *closer*`, ['It starts with *something familiar*', 'Then one detail changes'], `To understand it, we start with something familiar. Then one small detail changes everything.`),
        scene(`The *reveal*`, [`${subj} is *simpler* than it looks`], `And that is the reveal. ${subj} is much simpler than it looks.`, { say: 'the twist' }),
        scene(`So *remember*`, ['Familiar first', 'Then the *one detail*', 'Then the big picture'], `So remember: start with what's familiar, find the one detail that matters, and the big picture appears.`),
      ],
    };
  }
  if (req.style === 'vintage') {
    return {
      title: t,
      scenes: [
        scene('A Puzzling Morning', ['In which Meera has a question'], `Good morning, Arjun! I have a puzzler for you. ${t}`, { cast: ['meera', 'arjun'], speaker: 'meera', say: t, expr: 'surprised', setting: 'home' }),
        scene('Arjun Scratches His Head', ['A terrible mix-up!'], `Golly, Meera, I haven't the foggiest idea! Let's ask our clever friend Bot.`, { cast: ['meera', 'arjun'], speaker: 'arjun', say: "Golly! Let's ask Bot!", expr: 'worried', setting: 'home' }),
        scene('Bot Saves the Day', ['A simple explanation'], `Beep boop! It's simple, friends. Think of ${subj} like something you use every single day.`, { cast: ['meera', 'arjun', 'bot'], speaker: 'bot', say: "It's simple, friends!", expr: 'happy', setting: 'home' }),
        scene('The End', ['And everyone learned something'], `Hooray! Now we understand ${subj}. That's all, folks... until next time!`, { cast: ['meera', 'arjun', 'bot'], speaker: 'meera', say: 'Until next time!', expr: 'happy', setting: 'home' }),
      ],
    };
  }
  if (req.style === 'stickman' || req.style === 'story3d') {
    const set = req.style === 'story3d' ? (['park', 'classroom', 'space', 'park'] as const) : (['home', 'home', 'home', 'home'] as const);
    return {
      title: t,
      scenes: [
        scene('The question', [req.style === 'story3d' ? 'One sunny day...' : 'A big question'], `Arjun, I keep wondering. ${t}`, { cast: ['meera', 'arjun'], speaker: 'meera', say: t, expr: 'worried', setting: set[0] }),
        scene('Wrong guess', [req.style === 'story3d' ? 'At school...' : 'Hmm...'], `Easy! It's magic. Wait... no, I actually don't know. Let's ask Bot.`, { cast: ['meera', 'arjun'], speaker: 'arjun', say: "It's magic! ...Right?", expr: 'surprised', setting: set[1] }),
        scene('Bot explains', [req.style === 'story3d' ? 'Meanwhile, in space...' : 'Bot explains'], `Beep boop! Not magic. Think of ${subj} like something you use every day. Here's how it works.`, { cast: ['meera', 'arjun', 'bot'], speaker: 'bot', say: 'Not magic. Let me show you!', expr: 'happy', setting: set[2] }),
        scene('Aha!', [req.style === 'story3d' ? 'Back home' : 'Aha!'], `Oh! So that's ${subj}. That's actually simple. Thanks, Bot!`, { cast: ['meera', 'arjun', 'bot'], speaker: 'meera', say: "Oh! That's simple!", expr: 'happy', setting: set[3] }),
      ],
    };
  }
  if (req.style === 'charts') {
    return {
      title: t,
      scenes: [
        scene(`Learning *${subj}* takes practice`, ['#line %', 'Day 1: 5', 'Day 7: 30', 'Day 14: 55', 'Day 30: 90'], `Here's what learning ${subj} can look like over thirty days. Slow at first, then it clicks.`, { say: 'Illustrative example' }),
        scene('Where your *time* should go', ['#donut', 'Reading: 30', 'Practice: 50', 'Review: 20'], `Spend most of your time practising. Reading helps, but practice is where it sticks.`, { say: 'Illustrative example' }),
        scene('Your *30-day* plan', ['#timeline', 'Week 1: Learn the basics', 'Week 2: Build something small', 'Week 3: Fix and improve', 'Week 4: Share it'], `Week one, the basics. Week two, build something small. Week three, improve it. Week four, share it.`),
        scene('Watching vs *building*', ['#compare %', 'Just watching: 30', 'Building: 80'], `And remember: building teaches you far more than just watching.`, { say: 'Illustrative example' }),
      ],
    };
  }
  if (req.style === 'ugc') {
    const c = { cast: ['meera' as const], speaker: 'meera' as const, setting: 'home' as const };
    return {
      title: t,
      scenes: [
        scene(`POV: you finally get ${subj}`, ['wait for it'], `Okay, so someone asked me to explain ${subj} super simply. Let's do it.`, { ...c, say: `can you explain ${subj} like I'm 5?`, expr: 'happy' }),
        scene('Nobody explains it like this', ['think of it like...', 'something you use daily'], `Think of it like something you already use every day. Same idea, just a different name.`, { ...c, expr: 'talk' }),
        scene('The part that clicks', ['this is the trick'], `And here's the part that made it click for me. Once you see it, you can't unsee it.`, { ...c, expr: 'surprised' }),
        scene('Follow for part 2', ['part 2 tomorrow'], `That's it. Comment what I should explain next, and follow for part two.`, { ...c, expr: 'happy' }),
      ],
    };
  }
  if (req.style === 'stats') {
    return {
      title: t,
      scenes: [
        scene(`*${subj}* in numbers`, ['3 facts in 30 seconds'], `Here's ${subj} in numbers. Three facts in thirty seconds. Let's go.`, { setting: 'city' }),
        scene('Fact *one*', ['100% simple once explained'], `Fact one: it's one hundred percent simple once someone explains it well.`, { setting: 'city' }),
        scene('Top *3* reasons to learn it', ['It saves time', 'It is everywhere', 'It is *easy* to start'], `Top three reasons to learn it. Number three, it saves time. Number two, it's everywhere. And number one, it's easy to start.`, { setting: 'city' }),
        scene('Follow for *more*', ['1 new topic every day'], `Follow for one new topic every day.`, { setting: 'city' }),
      ],
    };
  }
  if (req.style === 'news') {
    return {
      title: t,
      scenes: [
        scene(`*${subj}*: what's happening`, ['Everyone is talking about it', 'Here is the simple version'], `Big story today: ${subj}. Everyone is talking about it, so here is the simple version.`, { say: 'BREAKING' }),
        scene('What it *means*', ['It affects *daily life*', 'Simple idea, big impact'], `What does it mean for you? It's a simple idea with a big impact on daily life.`, { say: 'EXPLAINED' }),
        scene('Why it *matters*', ['More people are *using it*', 'Experts are watching closely'], `Why does it matter? More and more people are using it, and experts are watching closely.`, { say: 'WHY IT MATTERS' }),
        scene('What *next*', ['Watch this space', 'Follow for daily updates'], `What happens next? Watch this space, and follow for simple daily updates.`, { say: 'WHAT NEXT' }),
      ],
    };
  }
  if (req.style === 'cartoon') {
    return {
      title: t,
      scenes: [
        { heading: 'The question', lines: ['A big question'], narration: `Hey Arjun, I have a question. ${t}`, cast: ['meera', 'arjun'], speaker: 'meera', say: t, expr: 'surprised', setting: 'park' },
        { heading: 'Not sure', lines: ['Hmm...'], narration: `Umm, I have heard about it, but I can't explain it. Let's ask Bot!`, cast: ['meera', 'arjun'], speaker: 'arjun', say: `Let's ask Bot!`, expr: 'worried', setting: 'park' },
        { heading: 'Bot explains', lines: ['Bot explains'], narration: `Beep boop! Think of ${subj} like something you already use every day. Let me show you with an example.`, cast: ['meera', 'arjun', 'bot'], speaker: 'bot', say: 'Like something you use every day!', expr: 'happy', setting: 'park' },
        { heading: 'The aha', lines: ['Aha!'], narration: `Oh! So that's how it works. That is actually simple!`, cast: ['meera', 'arjun', 'bot'], speaker: 'meera', say: `Oh! That's simple!`, expr: 'happy', setting: 'park' },
        { heading: 'Takeaway', lines: ['Remember this'], narration: `So remember: ${subj} is easy once you see a real example. See you next time!`, cast: ['meera', 'arjun', 'bot'], speaker: 'arjun', say: 'See you next time!', expr: 'happy', setting: 'park' },
      ],
    };
  }
  return {
    title: t,
    scenes: [
      { heading: `Today's topic`, lines: [`*${subj}*`, 'One idea at a time'], narration: `Hello everyone. Today's topic is: ${subj}. We will learn it one simple idea at a time.`, cast: [], speaker: 'meera', say: '', expr: 'talk', setting: 'classroom' },
      { heading: 'An everyday example', lines: ['Think of a daily life *example*', 'Something you already know'], narration: `Before any technical words, let's start with an example from daily life. Something you already know.`, cast: [], speaker: 'arjun', say: 'Sir, why start with an example?', expr: 'talk', setting: 'classroom' },
      { heading: `What is ${subj}?`, lines: [`${subj} = the *big idea*`, 'Write it in one line'], narration: `Good question. Because once you see the example, the definition becomes easy. So, ${subj} is the big idea we can write in one line.`, cast: [], speaker: 'meera', say: '', expr: 'talk', setting: 'classroom' },
      { heading: 'How it works', lines: ['Step 1: input', 'Step 2: *process*', 'Step 3: result'], narration: `Now, how does it work? First there is an input. Then we process it. And finally we get a result.`, cast: [], speaker: 'meera', say: '', expr: 'talk', setting: 'classroom' },
      { heading: 'Recap', lines: ['Example first', `Then the *definition*`, 'Then the steps'], narration: `Let's recap. Example first, then the definition, then the steps. That's ${subj}. See you in the next class.`, cast: [], speaker: 'meera', say: '', expr: 'talk', setting: 'classroom' },
    ],
  };
}
