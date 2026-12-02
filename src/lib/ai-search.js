// AI search: a plain-language question ("unclaimed tasks due this week at the park") goes to Gemini
// through Firebase AI Logic, together with a compact list of the community's issues, tasks and members.
// Gemini answers with the matching items, which the Search page shows as normal cards.
//
// Firebase AI Logic runs on the free Spark plan and keeps the model key on Google's side, so nothing
// secret ships in the app. Turn it on once: Firebase console > AI Logic > Get started > Gemini Developer API.
import { getAI, getGenerativeModel, GoogleAIBackend, Schema, ThinkingLevel } from 'firebase/ai';
import { app } from '../firebase.js';
import { todayISO } from './dates.js';

const MODEL = import.meta.env.VITE_AI_MODEL || 'gemini-3.6-flash';
const MAX_RESULTS = 30;

let model = null;
function getModel() {
  if (!model) {
    const ai = getAI(app, { backend: new GoogleAIBackend() });
    model = getGenerativeModel(ai, {
      model: MODEL,
      generationConfig: {
        temperature: 0.1,
        // Low thinking keeps answers to a few seconds. Matching items to a question doesn't need deep reasoning.
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: Schema.object({
          properties: {
            summary: Schema.string(),
            issues: Schema.array({ items: Schema.string() }),
            tasks: Schema.array({ items: Schema.string() }),
            members: Schema.array({ items: Schema.string() }),
          },
        }),
      },
    });
  }
  return model;
}

const clip = (text = '', n) => (text.length > n ? `${text.slice(0, n)}…` : text).replace(/\s+/g, ' ');

// Short keys (I3, T17, M5) instead of Firestore ids: fewer tokens, and easy to check the model's answer against.
export function buildCatalog({ issues, tasks, members, me }) {
  const keyOf = new Map();
  const byKey = new Map();
  const add = (prefix, list, kind) =>
    list.forEach((item, i) => {
      const key = `${prefix}${i + 1}`;
      keyOf.set(item.id, key);
      byKey.set(key, { kind, item });
    });
  add('I', issues, 'issue');
  add('T', tasks, 'task');
  add('M', members, 'member');

  const name = (id) => members.find((m) => m.id === id)?.name || 'nobody';
  const issueTitle = (id) => issues.find((i) => i.id === id)?.title || 'deleted issue';
  const active = (id) => tasks.filter((t) => t.assigneeId === id && t.status !== 'done').length;

  const lines = [
    `TODAY: ${todayISO()}`,
    `CURRENT USER ("me", "my"): ${me?.name || 'unknown'}`,
    '',
    'ISSUES (key | title | status | due | owner | description)',
    ...issues.map((i) => [keyOf.get(i.id), i.title, i.status, i.dueDate || '-', name(i.ownerId), clip(i.description, 140)].join(' | ')),
    '',
    'TASKS (key | title | status | due | assignee | issue | description)',
    ...tasks.map((t) => [keyOf.get(t.id), t.title, t.status, t.dueDate || '-', t.assigneeId ? name(t.assigneeId) : 'UNCLAIMED', issueTitle(t.issueId), clip(t.description, 90)].join(' | ')),
    '',
    'MEMBERS (key | name | active tasks)',
    ...members.map((m) => [keyOf.get(m.id), m.name, active(m.id)].join(' | ')),
  ];
  return { text: lines.join('\n'), byKey };
}

const INSTRUCTIONS = `You are the search engine for a volunteer group's task app.
Find the items in the DATA that best answer the user's search. Understand meaning, not just keywords:
synonyms ("cleanup" ~ "litter pickup"), places, skills, dates ("this week", "overdue" = due before TODAY and not done/resolved),
people ("Maria's tasks" = tasks assigned to Maria), and "me"/"my" = the CURRENT USER.
Task status: todo, doing, done. Issue status: open, in_progress, resolved. "Unclaimed"/"needs someone" = assignee UNCLAIMED.
Return only keys that appear in the DATA, best match first, at most ${MAX_RESULTS} per list.
Put a key in "issues", "tasks" or "members" by its prefix (I, T, M). Leave a list empty when nothing fits.
"summary" is one or two friendly sentences answering the search directly (counts, who, when).
In the summary, never mention keys like T12 or I3; use titles and people's names. Refer to people by name, not he/she.
Never invent items.`;

export async function aiSearch(question, data) {
  const { text, byKey } = buildCatalog(data);
  const prompt = `${INSTRUCTIONS}\n\nDATA:\n${text}\n\nSEARCH: ${question.trim()}`;
  let raw;
  try {
    const result = await getModel().generateContent(prompt);
    raw = result.response.text();
  } catch (error) {
    console.error(error);
    const message = String(error?.message || error);
    if (/App Check/i.test(message)) {
      throw new Error('AI search is blocked by App Check. In the Firebase console, open App Check > APIs and set Firebase AI Logic to Unenforced, or add a reCAPTCHA key in src/firebase.config.js.');
    }
    if (/api-not-enabled|firebasevertexai|firebaseml|AI Logic|PERMISSION_DENIED|403/i.test(message)) {
      throw new Error('AI search isn\'t switched on yet. In the Firebase console, open AI Logic and click Get started.');
    }
    if (/429|quota|RESOURCE_EXHAUSTED/i.test(message)) {
      throw new Error('AI search is busy right now. Wait a minute and try again.');
    }
    throw new Error('AI search failed. Check your connection and try again.');
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('AI search gave an answer it couldn\'t read. Try asking another way.');
  }
  // Sorted by key prefix rather than by which list the model used, and unknown keys are dropped.
  const list = (v) => (Array.isArray(v) ? v : []);
  const keys = [...new Set([...list(parsed.issues), ...list(parsed.tasks), ...list(parsed.members)].map((k) => String(k).trim()))];
  const pick = (kind) =>
    keys
      .map((k) => byKey.get(k))
      .filter((hit) => hit && hit.kind === kind)
      .map((hit) => hit.item)
      .slice(0, MAX_RESULTS);
  return {
    summary: typeof parsed.summary === 'string' ? parsed.summary : '',
    issues: pick('issue'),
    tasks: pick('task'),
    members: pick('member'),
  };
}
