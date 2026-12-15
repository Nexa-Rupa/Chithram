import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import type { Script, StyleId } from '../shared/types.ts';
import { getSecret } from './settings.ts';
import { askWriter, currentWriter, extractJson, writerLabel } from './ai.ts';

export interface ScriptRequest {
  style: StyleId;
  topic: string;
  audience: string;
  language: string;
  length: number; // seconds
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
});
const ScriptSchema = z.object({ title: z.string(), scenes: z.array(SceneSchema) });

// Scripts that arrive from an AI app over MCP (or the editor): only heading/lines/narration are required.
const LooseScene = z.object({
  heading: z.string().max(200).default(''),
  lines: z.array(z.string().max(400)).max(12).default([]),
  narration: z.string().trim().min(1, 'every scene needs narration').max(5000),
  cast: z.array(z.enum(['meera', 'arjun', 'bot'])).max(3).optional(),
  speaker: z.enum(['meera', 'arjun', 'bot']).optional(),
  say: z.string().max(400).optional(),
  expr: z.enum(['happy', 'talk', 'worried', 'surprised', 'neutral']).optional(),
  setting: z.enum(['classroom', 'park', 'home', 'space', 'city']).optional(),
  code: z.string().max(5000).optional(),
});
const LooseScript = z.object({ title: z.string().max(200).optional(), scenes: z.array(LooseScene).min(1).max(20) });

/** Validate a script from outside. Throws an Error with a readable message. */
export function parseScript(raw: unknown, fallbackTitle: string): Script {
  const r = LooseScript.safeParse(raw);
  if (!r.success) throw new Error(`Script is not valid: ${z.prettifyError(r.error)}`);
  return {
    title: r.data.title?.trim() || fallbackTitle,
    scenes: r.data.scenes.map((s) => ({ ...s, cast: s.cast ?? [], speaker: s.speaker ?? 'meera', say: s.say ?? '', expr: s.expr ?? 'talk', setting: s.setting ?? 'classroom', code: s.code ?? '' })),
  };
}

/** Writing rules for a style, for AI apps that write their own scripts. */
export const styleRules = (style: StyleId) => STYLE_RULES[style];

const WPS = 2.3; // spoken words per second for the local voice

function sceneCount(length: number) {
  return Math.max(3, Math.min(12, Math.round(length / 12)));
}

const STYLE_RULES: Record<StyleId, string> = {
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
};

const JSON_SHAPE = `Answer with ONLY one JSON object, no other text, in exactly this shape:
{"title": string, "scenes": [{"heading": string, "lines": string[], "narration": string, "cast": ("meera"|"arjun"|"bot")[], "speaker": "meera"|"arjun"|"bot", "say": string, "expr": "happy"|"talk"|"worried"|"surprised"|"neutral", "setting": "classroom"|"park"|"home"|"space"|"city", "code": string}]}
Every field is required in every scene (use "" or [] when a field is not used). Do not use any tools or files.`;

export async function writeScript(req: ScriptRequest): Promise<{ script: Script; source: 'claude' | 'template'; by?: string }> {
  const w = currentWriter();
  if (w) {
    try {
      // Claude via the API gets schema-checked output; every other writer answers in JSON we validate.
      const script = w.def.kind === 'anthropic' && w.model.startsWith('claude-') ? await writeWithClaude(req, w.model) : await writeWithAny(req, w);
      return { script, source: 'claude', by: writerLabel(w) ?? undefined };
    } catch (err) {
      console.warn(`[script] ${w.def.name} failed, using template:`, (err as Error).message);
    }
  }
  return { script: templateScript(req), source: 'template' };
}

function systemPrompt(req: ScriptRequest) {
  return `You write scripts for Chithram, an AI video studio for teachers and creators.
${STYLE_RULES[req.style]}
General rules: plain simple English (or the requested language for narration), short sentences, no jargon without an example, facts must be correct. Never mention real brands or real people.`;
}

function userPrompt(req: ScriptRequest) {
  const n = sceneCount(req.length);
  const words = Math.round(req.length * WPS);
  return `Topic: ${req.topic}
Audience: ${req.audience}
Narration language: ${req.language}
Target length: ${req.length} seconds, so about ${words} spoken words in total across exactly ${n} scenes.`;
}

async function writeWithAny(req: ScriptRequest, w: NonNullable<ReturnType<typeof currentWriter>>): Promise<Script> {
  const text = await askWriter(`${systemPrompt(req)}\n\n${JSON_SHAPE}`, userPrompt(req), w);
  const script = parseScript(extractJson(text), req.topic);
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
  return out;
}

/** Works with no API key: a simple, honest structure the user can edit before rendering. */
export function templateScript(req: ScriptRequest): Script {
  const t = req.topic.trim() || 'Something new';
  // "What is an API?" -> "an API", so template sentences read naturally.
  const subj = t.replace(/[?.!]+$/, '').replace(/^(what|how|why)\s+(is|are|does|do)\s+/i, '').trim() || t;
  const scene = (heading: string, lines: string[], narration: string, extra: Partial<Script['scenes'][number]> = {}) => ({ heading, lines, narration, cast: [], speaker: 'meera' as const, say: '', expr: 'talk' as const, setting: 'classroom' as const, code: '', ...extra });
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
