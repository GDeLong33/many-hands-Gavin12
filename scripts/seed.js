// Stress-test data for Game Plan: a youth soccer team's season. 20 team families, 60 events
// (games, practices, tournaments, fundraisers), 300 jobs and comments, written to the Firebase
// project in src/firebase.config.js.
//
//   node scripts/seed.js            add the data (refuses if the project already has 60+ events)
//   node scripts/seed.js --wipe     first delete everything the seed families created, then add the data
//   node scripts/seed.js --force    add it even if there are already 60+ events
//   node scripts/seed.js --numbers-only   only give the seed families jersey numbers, add nothing else
//
// No admin key is needed. Each family signs up through Firebase Auth like a real person and writes
// their own profile, events, jobs and comments, so every write also goes through firestore.rules.
// Members who already exist (you, if you signed up first) also get jobs, so everyone meets the
// "at least 10 tasks across at least 5 issues" target.
//
// In the database, events are stored as "issues" and jobs as "tasks"; only the app's wording changed.
// The families, events and jobs below were written by AI (Claude) for this class assignment.
import { initializeApp } from 'firebase/app';
import { createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, getFirestore, query, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { firebaseConfig } from '../src/firebase.config.js';

const PASSWORD = 'ManyHands-Seed-2026';
const EMAIL_DOMAIN = 'manyhands-seed.test';
const JOBS_PER_EVENT = 5;
const MIN_TASKS = 10;
const MIN_ISSUES = 5;
const EVENT_COUNT = 60;

// ---------------------------------------------------------------------------------------------
// Team families (one parent per family signs up): name, phone, jersey number
// ---------------------------------------------------------------------------------------------
const FAMILIES = [
  ['Maria Lopez', '(555) 201-4410', '10'], ['James Carter', '(555) 201-7782', '7'], ['Aisha Rahman', '(555) 202-1196', '23'],
  ['Daniel Kim', '(555) 202-5530', '4'], ['Priya Natarajan', '(555) 203-8814', '11'], ['Marcus Johnson', '(555) 203-2207', '9'],
  ['Emily Chen', '(555) 204-6651', '14'], ['Luis Hernandez', '(555) 204-9923', '3'], ['Grace Okafor', '(555) 205-3348', '21'],
  ['Tom Becker', '(555) 205-7716', '5'], ['Sofia Rossi', '(555) 206-4482', '17'], ['Kevin Nguyen', '(555) 206-1059', '2'],
  ['Hannah Weiss', '(555) 207-8835', '8'], ['Andre Williams', '(555) 207-2264', '19'], ['Fatima Ali', '(555) 208-5517', '6'],
  ['Ryan O\'Connor', '(555) 208-9901', '13'], ['Mei Tanaka', '(555) 209-3376', '22'], ['Carlos Mendoza', '(555) 209-6643', '15'],
  ['Olivia Brooks', '(555) 210-1128', '1'], ['Samuel Adeyemi', '(555) 210-4795', '99'],
];

// ---------------------------------------------------------------------------------------------
// Jobs by kind of event. {p} becomes the place, {o} the opponent.
// ---------------------------------------------------------------------------------------------
const JOBS = {
  home: [
    ['Bring halftime snacks', 'Orange slices and water for 16 players at halftime.'],
    ['Bring the team cooler', 'Fill the big cooler with ice and water bottles and bring it to {p}.'],
    ['Set up the nets and flags', 'Arrive 45 minutes early to put up the goal nets and corner flags at {p}.'],
    ['Run the scoreboard', 'Keep score and time on the scoreboard during the game against the {o}.'],
    ['Take game photos', 'Take photos during the game for the team page and the end-of-season slideshow.'],
    ['Line the field', 'Help the coach paint the field lines at {p} the evening before.'],
    ['Pack up the equipment', 'Take down nets and flags after the game and return the gear bag.'],
  ],
  away: [
    ['Drive a carpool (4 seats)', 'Drive four players to {p} and back. Leave the school lot 1 hour before kickoff.'],
    ['Drive a carpool (3 seats)', 'Drive three players to {p} and back. Booster seats not needed.'],
    ['Bring halftime snacks', 'Orange slices and water for 16 players at halftime.'],
    ['Bring the first-aid kit', 'Pick up the team first-aid kit from Coach and bring it to {p}.'],
    ['Collect carpool forms', 'Make sure every player riding has a signed carpool form.'],
    ['Share directions and parking', 'Post directions and parking tips for {p} in the team chat.'],
    ['Bring the team banner', 'Bring the Rockets banner and two zip ties to hang it on the fence.'],
  ],
  practice: [
    ['Help run drills', 'Help Coach run passing and shooting drills at {p}.'],
    ['Bring extra balls', 'Bring the bag of size 4 balls and the pump.'],
    ['Water and ice', 'Bring a case of water and a bag of ice to {p}.'],
    ['Set up cones', 'Arrive 15 minutes early to set up the cone course.'],
    ['Lock up the equipment shed', 'Stay after practice to put away gear and lock the shed at {p}.'],
    ['Keep the attendance sheet', 'Check players in and note who is missing.'],
    ['Carpool from school', 'Drive three players from school to {p} at 3:30.'],
  ],
  tournament: [
    ['Reserve the team tent spot', 'Get to {p} early and claim a tent spot near our fields.'],
    ['Bring the pop-up tent', 'Bring the 10x10 pop-up tent and weights.'],
    ['Organize the lunch order', 'Collect lunch orders and pick up sandwiches for the team.'],
    ['Book the hotel block', 'Call the hotel near {p} and set up a room block for families.'],
    ['Make the game schedule sheet', 'Print the schedule with field numbers and times for every family.'],
    ['Bring sunscreen and bug spray', 'Enough for the whole team for the day.'],
    ['Pay the tournament fee', 'Collect the fee from the team fund and pay online before the deadline.'],
  ],
  fundraiser: [
    ['Make the flyer', 'Design a flyer with the date, time and what the money is for.'],
    ['Post on social media', 'Share the fundraiser in the neighborhood groups and school newsletter.'],
    ['Run the cash box', 'Handle the cash box and card reader at {p}.'],
    ['Bring supplies', 'Bring the supplies on the list from the team closet to {p}.'],
    ['Set up tables and signs', 'Arrive early to set up tables and signs at {p}.'],
    ['Count and deposit the money', 'Count the money with a second parent and deposit it in the team account.'],
    ['Thank-you notes to sponsors', 'Write thank-you notes to the local businesses that helped.'],
  ],
  social: [
    ['Reserve the space', 'Reserve {p} for the evening.'],
    ['Order the cake', 'Order a sheet cake with the Rockets logo.'],
    ['Make the slideshow', 'Put together a slideshow of photos from the season.'],
    ['Buy the player awards', 'Order a medal or trophy for every player.'],
    ['Set up decorations', 'Blue and orange balloons and streamers at {p}.'],
    ['Organize the potluck sign-up', 'Make a list so we get mains, sides and desserts.'],
    ['Clean up afterward', 'Stay to clean up {p} and take out the trash.'],
  ],
  admin: [
    ['Hand out uniforms', 'Hand out jerseys, shorts and socks at {p}. Check sizes off the list.'],
    ['Collect medical forms', 'Make sure every family has turned in a medical release form.'],
    ['Update the team roster', 'Update the roster with jersey numbers and emergency contacts.'],
    ['Order missing gear', 'Order the shin guards and socks that families still need.'],
    ['Book the photographer', 'Confirm the photographer and the time slot at {p}.'],
    ['Send the reminder email', 'Email families the details and what to bring.'],
    ['Set up the sign-in table', 'Run the sign-in table at {p}.'],
  ],
};

// ---------------------------------------------------------------------------------------------
// The season: 60 events from about five weeks ago to seven weeks out.
// ---------------------------------------------------------------------------------------------
const OPPONENTS = ['Hawks', 'Falcons', 'Wildcats', 'Thunder', 'Stingers', 'Mustangs', 'Comets', 'Rapids', 'Bulldogs', 'Lightning', 'Panthers', 'Storm'];
const AWAY_FIELDS = ['Oak Hill Park', 'Lakeside Sports Complex', 'Westfield High School', 'Maple Grove Fields', 'Cedar Ridge Park', 'North Valley Complex'];
const HOME = 'Riverside Park Field 2';
const SPECIALS = [
  ['Uniform pickup night', 'Pick up jerseys, shorts and socks. Bring your size form.', 'admin', 'the school gym'],
  ['Parent meeting', 'Season kickoff meeting: schedule, carpools, snack rotation and team fund.', 'admin', 'the school library'],
  ['Team photo day', 'Individual and team photos. Full uniform, hair done, cleats on.', 'admin', HOME],
  ['Fall Classic tournament', 'Two-day tournament. Three group games guaranteed, playoffs Sunday.', 'tournament', 'Lakeside Sports Complex'],
  ['Turkey Cup tournament', 'Holiday tournament. Six-team bracket, all games on Saturday.', 'tournament', 'North Valley Complex'],
  ['Winter Indoor Cup', 'Indoor tournament. Short-sided games, turf shoes only.', 'tournament', 'the Riverside Indoor Center'],
  ['Car wash fundraiser', 'Raising money for new goals and tournament fees.', 'fundraiser', 'the Main Street gas station'],
  ['Bake sale fundraiser', 'Bake sale at the school basketball game.', 'fundraiser', 'the school lobby'],
  ['Pizza night fundraiser', '20 percent of sales come back to the team all evening.', 'fundraiser', 'Tony\'s Pizza'],
  ['Team pool party', 'Midseason party for players and siblings.', 'social', 'the community pool'],
  ['Watch party: pro game', 'Watching the pro game together on the big screen.', 'social', 'the Carter family\'s house'],
  ['End-of-season party', 'Awards, slideshow and pizza for the whole team.', 'social', 'the rec center party room'],
  ['Equipment swap', 'Bring outgrown cleats and shin guards, take what fits.', 'admin', 'the school gym'],
  ['Field cleanup day', 'Help the city clean up and re-seed our home field.', 'admin', HOME],
];

let seed = 20261201;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (list) => list[Math.floor(rand() * list.length)];
const pad = (n) => String(n).padStart(2, '0');
const dayFromNow = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

function buildSeason() {
  const events = [];
  // 14 special events spread across the season.
  SPECIALS.forEach(([title, description, kind, place], i) => events.push({ title, description, kind, place, day: -35 + Math.round((i * 84) / SPECIALS.length) }));
  // 22 games, alternating home and away, about every 4 days.
  for (let i = 0; i < 22; i++) {
    const o = OPPONENTS[i % OPPONENTS.length];
    const home = i % 2 === 0;
    const place = home ? HOME : AWAY_FIELDS[i % AWAY_FIELDS.length];
    events.push({
      title: home ? `Home game vs. ${o}` : `Away game @ ${o}`,
      description: home
        ? `League game against the ${o}. Arrive 45 minutes before kickoff in the blue jerseys.`
        : `League game at ${place}. Wear the white jerseys. Carpools leave the school lot an hour before kickoff.`,
      kind: home ? 'home' : 'away', place, opponent: o, day: -34 + i * 4,
    });
  }
  // 24 practices.
  const focus = ['passing drills', 'shooting', 'defense and marking', 'corner kicks', 'scrimmage', 'goalkeeper training', 'fitness', 'set pieces'];
  for (let i = 0; i < EVENT_COUNT - SPECIALS.length - 22; i++) {
    const f = focus[i % focus.length];
    events.push({
      title: `Practice: ${f}`,
      description: `Practice at ${HOME}, 5:00 to 6:30. Focus: ${f}. Bring water and shin guards.`,
      kind: 'practice', place: HOME, day: -33 + i * 3.5,
    });
  }
  return events
    .map((e) => {
      const day = Math.round(e.day);
      const status = day < 0 ? 'resolved' : day <= 6 ? 'in_progress' : 'open';
      return { ...e, day, status, dueDate: dayFromNow(day) };
    })
    .sort((a, b) => a.day - b.day);
}

const COMMENTS = [
  'I can take two more kids if anyone needs a ride.', 'Running about 10 minutes late, sorry!', 'Done! Got extra oranges too.',
  'Does anyone have a spare pump?', 'Checked with Coach, we are good to go.', 'Field might be wet, bring a towel.',
  'Great game today, so proud of these kids!', 'Can someone swap with me? Work conflict.', 'The cooler is in my trunk.',
  'Posted this in the team chat.', 'We need one more driver for this one.', 'Picked up the gear, it is in the shed.',
];

// ---------------------------------------------------------------------------------------------
// Firebase helpers
// ---------------------------------------------------------------------------------------------
const emailFor = (name) => `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@${EMAIL_DOMAIN}`;
const log = (...a) => console.log(...a);

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function signInFamily(name) {
  const email = emailFor(name);
  try {
    return (await createUserWithEmailAndPassword(auth, email, PASSWORD)).user;
  } catch (error) {
    if (error.code === 'auth/email-already-in-use') return (await signInWithEmailAndPassword(auth, email, PASSWORD)).user;
    throw error;
  }
}

// Deletes what this family created: comments, then the jobs on their events, then the events.
async function wipeFamily(uid) {
  let n = 0;
  for (const c of (await getDocs(query(collection(db, 'comments'), where('authorId', '==', uid)))).docs) { await deleteDoc(c.ref); n++; }
  for (const c of (await getDocs(query(collection(db, 'issueComments'), where('authorId', '==', uid)))).docs) { await deleteDoc(c.ref); n++; }
  for (const issue of (await getDocs(query(collection(db, 'issues'), where('ownerId', '==', uid)))).docs) {
    const jobs = (await getDocs(query(collection(db, 'tasks'), where('issueId', '==', issue.id)))).docs;
    const batch = writeBatch(db);
    jobs.forEach((j) => batch.delete(j.ref));
    await batch.commit();
    await deleteDoc(issue.ref);
    n += jobs.length + 1;
  }
  return n;
}

// ---------------------------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------------------------
async function main() {
  log(`Seeding Firebase project ${firebaseConfig.projectId}\n`);

  // 1. Families sign up and create their profiles (kept as-is if they already exist).
  const families = [];
  for (const [name, phone, number] of FAMILIES) {
    const user = await signInFamily(name);
    const ref = doc(db, 'members', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) await setDoc(ref, { name, email: user.email, phone, number, createdAt: serverTimestamp() });
    // Profiles made before jersey numbers existed get one now. A number someone changed by hand is kept.
    else if (!snap.data().number) await updateDoc(ref, { number });
    families.push({ id: user.uid, name });
  }
  log(`  ${families.length} families signed in, each with a jersey number`);

  if (process.argv.includes('--numbers-only')) {
    log('\nDone. Only jersey numbers were added; no events or jobs were changed.');
    return;
  }

  if (process.argv.includes('--wipe')) {
    let removed = 0;
    for (const f of families) {
      await signInWithEmailAndPassword(auth, emailFor(f.name), PASSWORD);
      removed += await wipeFamily(f.id);
    }
    log(`  wiped ${removed} old documents`);
  }

  // Anyone who signed up through the app (you) gets jobs too.
  const existing = (await getDocs(collection(db, 'members'))).docs.map((d) => ({ id: d.id, name: d.data().name }));
  const familyIds = new Set(families.map((f) => f.id));
  const realMembers = existing.filter((m) => !familyIds.has(m.id));
  const everyone = [...families, ...realMembers];
  if (realMembers.length) log(`  + ${realMembers.length} existing member(s): ${realMembers.map((m) => m.name).join(', ')}`);

  const eventCount = (await getDocs(collection(db, 'issues'))).size;
  if (eventCount >= EVENT_COUNT && !process.argv.includes('--force')) {
    log(`\nThe project already has ${eventCount} events, so it looks seeded already. Use --wipe to replace them or --force to add more.`);
    return;
  }

  // 2. Plan who holds which job. Job j of event i goes to member (i * 5 + j) mod N, which spreads every
  //    member's jobs across many different events. Then some jobs on upcoming events are freed up so
  //    the board has open spots, but never below 10 jobs or 5 events for anybody.
  const N = everyone.length;
  const plan = buildSeason().map((event, i) => {
    const templates = [...JOBS[event.kind]].sort(() => rand() - 0.5).slice(0, JOBS_PER_EVENT);
    return {
      ...event,
      owner: families[i % families.length],
      jobs: templates.map(([t, d], j) => ({
        title: t,
        description: d.replaceAll('{p}', event.place).replaceAll('{o}', event.opponent || 'other team'),
        assignee: everyone[(i * JOBS_PER_EVENT + j) % N],
      })),
    };
  });
  const holdings = () => {
    const m = new Map(everyone.map((p) => [p.id, { tasks: 0, issues: new Set() }]));
    plan.forEach((ev, i) => ev.jobs.forEach((t) => { if (t.assignee) { m.get(t.assignee.id).tasks++; m.get(t.assignee.id).issues.add(i); } }));
    return m;
  };
  let h = holdings();
  plan.forEach((ev) => {
    if (ev.status === 'resolved') return;
    ev.jobs.forEach((t) => {
      const s = t.assignee && h.get(t.assignee.id);
      if (s && rand() < 0.22 && s.tasks > MIN_TASKS && s.issues.size > MIN_ISSUES) {
        const others = ev.jobs.filter((o) => o !== t && o.assignee?.id === t.assignee.id).length;
        if (others > 0 || s.issues.size - 1 >= MIN_ISSUES) {
          t.assignee = null;
          h = holdings();
        }
      }
    });
  });

  const totalJobs = plan.reduce((n, e) => n + e.jobs.length, 0);
  const short = everyone.filter((p) => h.get(p.id).tasks < MIN_TASKS || h.get(p.id).issues.size < MIN_ISSUES);
  if (everyone.length < 20 || plan.length < 60 || totalJobs < 200 || short.length) {
    throw new Error(`Plan misses a target: ${everyone.length} members, ${plan.length} events, ${totalJobs} jobs, short: ${short.map((p) => p.name)}`);
  }

  // 3. Each event's owner signs in, creates the event, then its jobs (the rules need the event to exist first).
  const createdJobs = [];
  let n = 0;
  for (const owner of families) {
    const mine = plan.filter((ev) => ev.owner.id === owner.id);
    if (!mine.length) continue;
    await signInWithEmailAndPassword(auth, emailFor(owner.name), PASSWORD);
    for (const ev of mine) {
      const ref = await addDoc(collection(db, 'issues'), {
        title: ev.title, description: ev.description, status: ev.status,
        dueDate: ev.dueDate, ownerId: owner.id, createdAt: serverTimestamp(),
      });
      const batch = writeBatch(db);
      for (const t of ev.jobs) {
        let status = 'todo';
        if (ev.status === 'resolved') status = 'done';
        else if (t.assignee) status = ev.status === 'in_progress' ? pick(['todo', 'doing', 'doing', 'done']) : pick(['todo', 'todo', 'todo', 'doing']);
        const jobRef = doc(collection(db, 'tasks'));
        batch.set(jobRef, {
          issueId: ref.id, title: t.title, description: t.description, status,
          assigneeId: t.assignee?.id ?? null, createdBy: owner.id, dueDate: ev.dueDate, createdAt: serverTimestamp(),
        });
        createdJobs.push({ id: jobRef.id, assignee: t.assignee });
      }
      await batch.commit();
      n++;
      log(`  event ${String(n).padStart(2)}/${plan.length}  ${ev.dueDate}  ${ev.title}`);
    }
  }

  // 4. Families comment on jobs they hold.
  let comments = 0;
  for (const f of families) {
    const held = createdJobs.filter((t) => t.assignee?.id === f.id);
    if (!held.length) continue;
    await signInWithEmailAndPassword(auth, emailFor(f.name), PASSWORD);
    for (let k = 0; k < 3; k++) {
      await addDoc(collection(db, 'comments'), { taskId: pick(held).id, authorId: f.id, text: pick(COMMENTS), createdAt: serverTimestamp() });
      comments++;
    }
  }
  await signOut(auth);

  // 5. Report.
  log(`\nDone: ${everyone.length} members, ${plan.length} events, ${totalJobs} jobs, ${comments} comments.`);
  log(`Open spots (unclaimed jobs): ${createdJobs.filter((t) => !t.assignee).length}`);
  log('\nMember                  jobs  events');
  for (const p of everyone) {
    const s = h.get(p.id);
    log(`  ${p.name.padEnd(20)} ${String(s.tasks).padStart(5)}  ${String(s.issues.size).padStart(6)}`);
  }
  log(`\nFamily logins: <first>.<last>@${EMAIL_DOMAIN}, password ${PASSWORD}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\nSeeding failed:', error.code || '', error.message);
    process.exit(1);
  });
