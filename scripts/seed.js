// Stress-test data for Many Hands: 20 volunteers, 60 issues, 300 tasks and comments, written to the
// Firebase project in src/firebase.config.js.
//
//   node scripts/seed.js            add the data (refuses if the project already has 60+ issues)
//   node scripts/seed.js --force    add it anyway
//
// No admin key is needed. Each volunteer signs up through Firebase Auth like a real person and writes
// their own profile, issues, tasks and comments, so every write also goes through firestore.rules.
// Members who already exist (you, if you signed up first) also get tasks, so everyone meets the
// "at least 10 tasks across at least 5 issues" target.
//
// The volunteers, issues and tasks below were written by AI (Claude) for this class assignment.
import { initializeApp } from 'firebase/app';
import { createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { addDoc, collection, doc, getDocs, getFirestore, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { firebaseConfig } from '../src/firebase.config.js';

const PASSWORD = 'ManyHands-Seed-2026';
const EMAIL_DOMAIN = 'manyhands-seed.test';
const TASKS_PER_ISSUE = 5;
const MIN_TASKS = 10;
const MIN_ISSUES = 5;

// ---------------------------------------------------------------------------------------------
// Volunteers
// ---------------------------------------------------------------------------------------------
const VOLUNTEERS = [
  ['Maria Lopez', '(555) 201-4410'], ['James Carter', '(555) 201-7782'], ['Aisha Rahman', '(555) 202-1196'],
  ['Daniel Kim', '(555) 202-5530'], ['Priya Natarajan', '(555) 203-8814'], ['Marcus Johnson', '(555) 203-2207'],
  ['Emily Chen', '(555) 204-6651'], ['Luis Hernandez', '(555) 204-9923'], ['Grace Okafor', '(555) 205-3348'],
  ['Tom Becker', '(555) 205-7716'], ['Sofia Rossi', '(555) 206-4482'], ['Kevin Nguyen', '(555) 206-1059'],
  ['Hannah Weiss', '(555) 207-8835'], ['Andre Williams', '(555) 207-2264'], ['Fatima Ali', '(555) 208-5517'],
  ['Ryan O\'Connor', '(555) 208-9901'], ['Mei Tanaka', '(555) 209-3376'], ['Carlos Mendoza', '(555) 209-6643'],
  ['Olivia Brooks', '(555) 210-1128'], ['Samuel Adeyemi', '(555) 210-4795'],
];

// ---------------------------------------------------------------------------------------------
// Task templates by kind of issue. {p} becomes the issue's place.
// ---------------------------------------------------------------------------------------------
const TASKS = {
  food: [
    ['Sort donated cans', 'Check dates and sort cans by type at {p}. Toss anything dented or expired.'],
    ['Pick up bread donation', 'Rise Bakery has day-old bread ready at 4pm. Bring two crates to {p}.'],
    ['Staff the check-in table', 'Greet families, take names and hand out numbers at {p}.'],
    ['Pack grocery bags', 'Pack 50 bags: rice, beans, pasta, canned veg and peanut butter.'],
    ['Drive the delivery route', 'Deliver boxes to 8 homebound neighbors. Route sheet is in the office at {p}.'],
    ['Restock the shelves', 'Move stock from the back room to the front shelves before opening.'],
    ['Make signs for the line', 'Big, clear signs in English and Spanish for the pickup line at {p}.'],
  ],
  cleanup: [
    ['Bring trash grabbers and gloves', 'We need 20 grabbers and gloves in all sizes at {p}.'],
    ['Haul bags to the dumpster', 'Someone with a truck or wagon to move full bags to the city dumpster.'],
    ['Post flyers about the cleanup', 'Put flyers up at the library, coffee shop and grocery store near {p}.'],
    ['Sort recycling from trash', 'Separate bottles and cans from the rest so they can be recycled.'],
    ['Bring water and snacks', 'Water and granola bars for about 25 volunteers.'],
    ['Take before and after photos', 'Photos of {p} before we start and after, for the newsletter.'],
    ['Call the city about pickup', 'Ask Public Works to collect the bag pile at {p} on Monday.'],
  ],
  tutoring: [
    ['Tutor math, grades 4-6', 'One hour of fractions and word problems at {p}.'],
    ['Lead reading circle', 'Read aloud with a small group of 2nd graders at {p}.'],
    ['Prepare worksheet packets', 'Print and staple 30 practice packets for this week.'],
    ['Help with homework drop-in', 'Answer questions at the open homework table at {p}.'],
    ['Organize the book shelf', 'Sort donated books by reading level and label the bins.'],
    ['Bring healthy snacks', 'Snacks for about 20 kids. No nuts, please.'],
    ['Text parents a reminder', 'Send the reminder about session times to the parent group.'],
  ],
  seniors: [
    ['Visit and play cards', 'Spend an afternoon with residents at {p}. Bring a deck of cards.'],
    ['Drive to a doctor appointment', 'Ride for a resident from {p} to the clinic and back.'],
    ['Help set up video calls', 'Show residents how to video call their families on a tablet.'],
    ['Pick up prescriptions', 'Collect prescriptions from the pharmacy for two residents.'],
    ['Run the bingo hour', 'Call numbers and hand out small prizes at {p}.'],
    ['Write holiday cards', 'Write and sign cards for every resident at {p}.'],
    ['Rake a neighbor\'s yard', 'An older neighbor near {p} needs leaves raked and bagged.'],
  ],
  drive: [
    ['Set up donation bins', 'Put labeled bins at the entrance of {p}.'],
    ['Sort donations by size', 'Sort everything into child, teen and adult sizes.'],
    ['Wash and fold items', 'Wash donated items and fold them for display.'],
    ['Post on social media', 'Share the drive on the neighborhood groups with drop-off times.'],
    ['Deliver to the shelter', 'Take sorted boxes from {p} to the family shelter.'],
    ['Count and log donations', 'Keep a tally so we can report totals to donors.'],
    ['Staff the drop-off table', 'Thank donors and hand out receipts at {p}.'],
  ],
  garden: [
    ['Build a raised bed', 'Assemble one 4x8 raised bed from the lumber at {p}.'],
    ['Haul compost', 'Move two yards of compost from the pile to the beds.'],
    ['Plant seedlings', 'Plant tomato, pepper and herb starts in the new beds at {p}.'],
    ['Fix the hose and spigot', 'The spigot at {p} leaks. Replace the washer or the whole thing.'],
    ['Set up a watering schedule', 'Make a sign-up sheet so beds get watered every day.'],
    ['Weed the paths', 'Pull weeds along the paths and lay down fresh wood chips.'],
    ['Harvest for the pantry', 'Pick ripe produce and take it to the food pantry.'],
  ],
  repair: [
    ['Patch and paint walls', 'Patch holes and repaint the main room at {p}.'],
    ['Fix the broken door hinge', 'The back door at {p} won\'t close. Replace the hinge.'],
    ['Replace light bulbs', 'Swap the burned-out bulbs for LEDs throughout {p}.'],
    ['Get quotes for materials', 'Price out paint, lumber and hardware from two stores.'],
    ['Borrow a ladder and tools', 'We need a 10-foot ladder, a drill and a level at {p}.'],
    ['Clean up after the work day', 'Sweep, take out trash and return borrowed tools.'],
    ['Check the smoke detectors', 'Test every smoke detector at {p} and replace batteries.'],
  ],
  event: [
    ['Reserve tables and chairs', 'Book 10 tables and 60 chairs from the rec center for {p}.'],
    ['Make the flyer', 'Design a one-page flyer with date, time and place.'],
    ['Set up and decorate', 'Arrive an hour early at {p} to set up tables and decorations.'],
    ['Run the sign-in table', 'Welcome people and collect emails for the newsletter.'],
    ['Coordinate food donations', 'Ask local restaurants to donate trays of food.'],
    ['Handle music and sound', 'Bring a speaker and run the playlist at {p}.'],
    ['Tear down and clean up', 'Fold tables, stack chairs and leave {p} clean.'],
  ],
  animals: [
    ['Walk shelter dogs', 'Walk dogs at {p} for an hour. Leashes are by the door.'],
    ['Clean the cat room', 'Clean litter boxes and wipe down cages at {p}.'],
    ['Photograph adoptable pets', 'Take bright, friendly photos for the adoption page.'],
    ['Collect pet food donations', 'Pick up donated food from the pet store drop box.'],
    ['Staff the adoption event', 'Help families meet animals at the adoption event at {p}.'],
    ['Wash blankets and towels', 'Wash and dry the donated blankets for the kennels.'],
    ['Foster a kitten for a week', 'Take one kitten home until it\'s big enough for adoption.'],
  ],
  outreach: [
    ['Pack care kits', 'Pack kits with socks, toothbrush, soap and snacks at {p}.'],
    ['Hand out kits downtown', 'Walk the downtown route in pairs and hand out kits.'],
    ['Collect warm socks', 'Ask the school and churches for new warm socks.'],
    ['Serve dinner', 'Serve hot dinner at {p} from 5 to 7pm.'],
    ['Wash dishes after dinner', 'Wash and put away dishes after the meal at {p}.'],
    ['Update the resource sheet', 'Check phone numbers and hours on the help resource list.'],
    ['Drive the supply run', 'Pick up supplies from the wholesale store for {p}.'],
  ],
};

// ---------------------------------------------------------------------------------------------
// 60 issues: [title, description, kind, place, status]
// ---------------------------------------------------------------------------------------------
const ISSUES = [
  ['Thanksgiving Food Pantry Rush', 'Twice the usual families are expected this week. We need extra hands for sorting and pickup.', 'food', 'the Eastside Pantry', 'in_progress'],
  ['Weekly Grocery Delivery for Seniors', 'Weekly grocery boxes for homebound seniors on the north side.', 'food', 'the Eastside Pantry', 'open'],
  ['School Weekend Backpack Program', 'Kids at Lincoln Elementary go home Friday with food for the weekend.', 'food', 'Lincoln Elementary', 'open'],
  ['Holiday Meal Boxes', 'Boxes with a full holiday dinner for 120 families.', 'food', 'St. Mark\'s Hall', 'open'],
  ['Mobile Pantry at the Apartments', 'Monthly pop-up pantry in the Oakview Apartments parking lot.', 'food', 'Oakview Apartments', 'open'],
  ['Pantry Inventory Overhaul', 'The back room is a mess. Count, label and reorganize everything.', 'food', 'the Eastside Pantry', 'resolved'],
  ['Riverside Park Cleanup', 'Litter has piled up along the river trail since the summer festival.', 'cleanup', 'Riverside Park', 'in_progress'],
  ['Main Street Litter Pickup', 'Monthly sweep of Main Street from the library to the train station.', 'cleanup', 'Main Street', 'open'],
  ['Creek Restoration Day', 'Pull trash and invasive plants out of Miller Creek.', 'cleanup', 'Miller Creek', 'open'],
  ['Schoolyard Spring Cleanup', 'Get the Lincoln Elementary playground ready for spring.', 'cleanup', 'Lincoln Elementary', 'open'],
  ['Beach Cleanup Saturday', 'Our quarterly lakefront cleanup with the scouts.', 'cleanup', 'North Beach', 'resolved'],
  ['Graffiti Removal on Elm Street', 'Paint over graffiti on the underpass walls.', 'cleanup', 'the Elm Street underpass', 'open'],
  ['After-School Math Help', 'Kids in grades 4-6 are falling behind in math. Tuesday and Thursday sessions.', 'tutoring', 'the Public Library', 'in_progress'],
  ['Reading Buddies Program', 'Volunteers read one-on-one with early readers.', 'tutoring', 'Lincoln Elementary', 'open'],
  ['GED Study Group', 'Adults studying for the GED meet Wednesday nights.', 'tutoring', 'the Community Center', 'open'],
  ['English Conversation Club', 'Practice English with new neighbors over coffee.', 'tutoring', 'the Community Center', 'open'],
  ['Summer Reading Challenge', 'Keep kids reading over summer break with prizes.', 'tutoring', 'the Public Library', 'resolved'],
  ['Computer Basics Class', 'Teach email, web browsing and job applications to adults.', 'tutoring', 'the Public Library', 'open'],
  ['Maplewood Senior Visits', 'Weekly visits so residents have company.', 'seniors', 'Maplewood Senior Living', 'in_progress'],
  ['Rides to Medical Appointments', 'Seniors without cars need rides to the clinic.', 'seniors', 'Maplewood Senior Living', 'open'],
  ['Senior Tech Help Day', 'Help with phones, tablets and video calls.', 'seniors', 'the Community Center', 'open'],
  ['Fall Yard Help for Seniors', 'Rake leaves and clean gutters for older neighbors.', 'seniors', 'the Oak Hill neighborhood', 'open'],
  ['Holiday Cards for Residents', 'Every resident gets a handwritten card.', 'seniors', 'Maplewood Senior Living', 'open'],
  ['Bingo Night Volunteers', 'Monthly bingo is the residents\' favorite night.', 'seniors', 'Maplewood Senior Living', 'resolved'],
  ['Winter Coat Drive', 'Coats for kids and adults before the first freeze.', 'drive', 'the Community Center', 'in_progress'],
  ['Back-to-School Supply Drive', 'Backpacks and supplies for 200 students.', 'drive', 'Lincoln Elementary', 'resolved'],
  ['Diaper and Formula Drive', 'The family shelter is out of diapers and formula.', 'drive', 'St. Mark\'s Hall', 'open'],
  ['Book Drive for the Library', 'Restock the children\'s section with gently used books.', 'drive', 'the Public Library', 'open'],
  ['Shoe Drive for Students', 'New sneakers for kids who need them.', 'drive', 'Lincoln Elementary', 'open'],
  ['Blanket Drive for the Shelter', 'Warm blankets before winter.', 'drive', 'the Community Center', 'open'],
  ['Community Garden Expansion', 'Add six new raised beds on the south lot.', 'garden', 'the Hope Street Garden', 'in_progress'],
  ['Spring Planting Day', 'Plant the whole garden in one day.', 'garden', 'the Hope Street Garden', 'open'],
  ['School Garden Club', 'Teach kids to grow vegetables at school.', 'garden', 'Lincoln Elementary', 'open'],
  ['Pollinator Garden at the Library', 'Native flowers for bees and butterflies.', 'garden', 'the Public Library', 'open'],
  ['Garden Tool Shed Rebuild', 'The old shed is falling apart.', 'garden', 'the Hope Street Garden', 'resolved'],
  ['Fresh Produce for the Pantry', 'Grow extra vegetables for pantry families.', 'garden', 'the Hope Street Garden', 'open'],
  ['Community Center Repairs', 'Patch walls, fix doors and repaint the main hall.', 'repair', 'the Community Center', 'in_progress'],
  ['Shelter Kitchen Fix-Up', 'The shelter kitchen needs paint, lights and a new faucet.', 'repair', 'St. Mark\'s Hall', 'open'],
  ['Wheelchair Ramp for the Garcias', 'Build a ramp so Mr. Garcia can get in and out of his home.', 'repair', 'the Garcia home on 5th Street', 'open'],
  ['Playground Repair', 'Broken swing seats and a loose slide rail.', 'repair', 'Riverside Park', 'open'],
  ['Weatherproofing Homes', 'Seal windows and doors for low-income homeowners before winter.', 'repair', 'the Oak Hill neighborhood', 'open'],
  ['Little Free Library Builds', 'Build and install three little free libraries.', 'repair', 'the Elm Street block', 'resolved'],
  ['Neighborhood Block Party', 'Summer block party to meet the neighbors.', 'event', 'the Elm Street block', 'open'],
  ['Fall Festival Fundraiser', 'Pumpkin carving, games and a bake sale.', 'event', 'the Community Center', 'resolved'],
  ['Community Health Fair', 'Free screenings, flu shots and health info.', 'event', 'the Community Center', 'open'],
  ['Volunteer Appreciation Dinner', 'Thank everyone who pitched in this year.', 'event', 'St. Mark\'s Hall', 'open'],
  ['Movie Night in the Park', 'Free outdoor movie for families.', 'event', 'Riverside Park', 'open'],
  ['Holiday Toy Giveaway', 'Toys for 150 kids from our partner families.', 'event', 'the Community Center', 'in_progress'],
  ['Shelter Dog Walking', 'Dogs at the shelter need daily walks.', 'animals', 'the Paws Animal Shelter', 'in_progress'],
  ['Pet Adoption Weekend', 'Big adoption event to clear the shelter before winter.', 'animals', 'the Paws Animal Shelter', 'open'],
  ['Pet Food Pantry', 'Pet food for families who are struggling.', 'animals', 'the Eastside Pantry', 'open'],
  ['Kitten Foster Program', 'Kitten season is here and we need foster homes.', 'animals', 'the Paws Animal Shelter', 'open'],
  ['Shelter Laundry Day', 'Mountains of blankets and towels need washing.', 'animals', 'the Paws Animal Shelter', 'resolved'],
  ['Warm Socks Campaign', 'New socks are the most requested item downtown.', 'outreach', 'the Downtown Center', 'in_progress'],
  ['Tuesday Community Dinner', 'Hot meal for anyone who needs one.', 'outreach', 'St. Mark\'s Hall', 'open'],
  ['Care Kit Assembly', 'Assemble 300 care kits for the winter.', 'outreach', 'the Downtown Center', 'open'],
  ['Cold Weather Shelter Support', 'Extra help on nights below freezing.', 'outreach', 'the Downtown Center', 'open'],
  ['Resource Guide Update', 'Our printed guide to local help is out of date.', 'outreach', 'the Community Center', 'open'],
  ['Hygiene Supply Drive', 'Soap, shampoo and toothpaste for the shelter.', 'outreach', 'St. Mark\'s Hall', 'resolved'],
  ['Laundry Day for Families', 'Free laundry day at the laundromat for families in need.', 'outreach', 'the Elm Street Laundromat', 'open'],
];

const COMMENTS = [
  'I can bring my truck for this.', 'Running about 15 minutes late, sorry!', 'Done! Took a few photos too.',
  'Does anyone have extra gloves?', 'I checked with the manager and we\'re good to go.', 'Halfway through, will finish tomorrow.',
  'Great turnout today, thank you all!', 'Can someone cover for me Thursday?', 'The key is with the front desk.',
  'I posted this in the neighborhood group.', 'We need about 10 more people for this one.', 'Picked up the supplies, they\'re in the back room.',
];

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------
let seed = 20261201;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (list) => list[Math.floor(rand() * list.length)];
const pad = (n) => String(n).padStart(2, '0');
const dayFromNow = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const emailFor = (name) => `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@${EMAIL_DOMAIN}`;
const log = (...a) => console.log(...a);

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function signInVolunteer(name) {
  const email = emailFor(name);
  try {
    return (await createUserWithEmailAndPassword(auth, email, PASSWORD)).user;
  } catch (error) {
    if (error.code === 'auth/email-already-in-use') return (await signInWithEmailAndPassword(auth, email, PASSWORD)).user;
    throw error;
  }
}

// ---------------------------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------------------------
async function main() {
  log(`Seeding Firebase project ${firebaseConfig.projectId}\n`);

  // 1. Volunteers sign up and create their profiles.
  const volunteers = [];
  for (const [name, phone] of VOLUNTEERS) {
    const user = await signInVolunteer(name);
    await setDoc(doc(db, 'members', user.uid), { name, email: user.email, phone, createdAt: serverTimestamp() });
    volunteers.push({ id: user.uid, name });
    log(`  member  ${name}`);
  }

  // Anyone who signed up through the app (you) gets tasks too.
  const existing = (await getDocs(collection(db, 'members'))).docs.map((d) => ({ id: d.id, name: d.data().name }));
  const volunteerIds = new Set(volunteers.map((v) => v.id));
  const realMembers = existing.filter((m) => !volunteerIds.has(m.id));
  const everyone = [...volunteers, ...realMembers];
  if (realMembers.length) log(`  + ${realMembers.length} existing member(s): ${realMembers.map((m) => m.name).join(', ')}`);

  const issueCount = (await getDocs(collection(db, 'issues'))).size;
  if (issueCount >= ISSUES.length && !process.argv.includes('--force')) {
    log(`\nThe project already has ${issueCount} issues, so it looks seeded already. Use --force to add more.`);
    return;
  }

  // 2. Plan who holds which task. Task j of issue i goes to member (i * 5 + j) mod N, which spreads every
  //    member's tasks across many different issues. Then some tasks are freed up so the board has
  //    "needs someone" work, but never below 10 tasks or 5 issues for anybody.
  const N = everyone.length;
  const plan = ISSUES.map(([title, description, kind, place, issueStatus], i) => {
    const templates = [...TASKS[kind]].sort(() => rand() - 0.5).slice(0, TASKS_PER_ISSUE);
    return {
      title, description, kind, place, status: issueStatus,
      owner: volunteers[i % volunteers.length],
      dueDate: issueStatus === 'resolved' ? dayFromNow(-Math.floor(rand() * 40) - 5) : rand() < 0.85 ? dayFromNow(Math.floor(rand() * 50) - 5) : null,
      tasks: templates.map(([t, d], j) => ({ title: t, description: d.replaceAll('{p}', place), assignee: everyone[(i * TASKS_PER_ISSUE + j) % N] })),
    };
  });
  const holdings = () => {
    const m = new Map(everyone.map((p) => [p.id, { tasks: 0, issues: new Set() }]));
    plan.forEach((issue, i) => issue.tasks.forEach((t) => { if (t.assignee) { m.get(t.assignee.id).tasks++; m.get(t.assignee.id).issues.add(i); } }));
    return m;
  };
  let h = holdings();
  plan.forEach((issue, i) => {
    if (issue.status === 'resolved') return;
    issue.tasks.forEach((t) => {
      const s = t.assignee && h.get(t.assignee.id);
      if (s && rand() < 0.2 && s.tasks > MIN_TASKS && s.issues.size > MIN_ISSUES) {
        // Only free it if the member keeps another task on this issue, or has issues to spare.
        const others = issue.tasks.filter((o) => o !== t && o.assignee?.id === t.assignee.id).length;
        if (others > 0 || s.issues.size - 1 >= MIN_ISSUES) {
          t.assignee = null;
          h = holdings();
        }
      }
    });
  });

  // Check the targets before writing anything.
  const totalTasks = plan.reduce((n, i) => n + i.tasks.length, 0);
  const short = everyone.filter((p) => h.get(p.id).tasks < MIN_TASKS || h.get(p.id).issues.size < MIN_ISSUES);
  if (everyone.length < 20 || plan.length < 60 || totalTasks < 200 || short.length) {
    throw new Error(`Plan misses a target: ${everyone.length} members, ${plan.length} issues, ${totalTasks} tasks, short: ${short.map((p) => p.name)}`);
  }

  // 3. Each issue's owner signs in, creates the issue, then its tasks (the rules need the issue to exist first).
  const createdTasks = [];
  let n = 0;
  for (const owner of volunteers) {
    const mine = plan.filter((issue) => issue.owner.id === owner.id);
    if (!mine.length) continue;
    await signInWithEmailAndPassword(auth, emailFor(owner.name), PASSWORD);
    for (const issue of mine) {
      const ref = await addDoc(collection(db, 'issues'), {
        title: issue.title, description: issue.description, status: issue.status,
        dueDate: issue.dueDate, ownerId: owner.id, createdAt: serverTimestamp(),
      });
      const batch = writeBatch(db);
      for (const t of issue.tasks) {
        let status = 'todo';
        if (issue.status === 'resolved') status = 'done';
        else if (t.assignee) status = pick(['todo', 'todo', 'doing', 'doing', 'done']);
        const dueDate = issue.dueDate && rand() < 0.8 ? dayFromNow(Math.floor(rand() * 35) - 7) : null;
        const taskRef = doc(collection(db, 'tasks'));
        batch.set(taskRef, {
          issueId: ref.id, title: t.title, description: t.description, status,
          assigneeId: t.assignee?.id ?? null, createdBy: owner.id, dueDate, createdAt: serverTimestamp(),
        });
        createdTasks.push({ id: taskRef.id, issueId: ref.id, assignee: t.assignee });
      }
      await batch.commit();
      n++;
      log(`  issue ${String(n).padStart(2)}/60  ${issue.title}  (${issue.tasks.length} tasks)`);
    }
  }

  // 4. A few volunteers comment on tasks they hold.
  let comments = 0;
  for (const v of volunteers) {
    const held = createdTasks.filter((t) => t.assignee?.id === v.id);
    if (!held.length) continue;
    await signInWithEmailAndPassword(auth, emailFor(v.name), PASSWORD);
    for (let k = 0; k < 3; k++) {
      await addDoc(collection(db, 'comments'), { taskId: pick(held).id, authorId: v.id, text: pick(COMMENTS), createdAt: serverTimestamp() });
      comments++;
    }
  }
  await signOut(auth);

  // 5. Report.
  log(`\nDone: ${everyone.length} members, ${plan.length} issues, ${totalTasks} tasks, ${comments} comments.`);
  log(`Unclaimed tasks: ${createdTasks.filter((t) => !t.assignee).length}`);
  log('\nMember                 tasks  issues');
  for (const p of everyone) {
    const s = h.get(p.id);
    log(`  ${p.name.padEnd(20)} ${String(s.tasks).padStart(5)}  ${String(s.issues.size).padStart(6)}`);
  }
  log(`\nVolunteer logins: <first>.<last>@${EMAIL_DOMAIN}, password ${PASSWORD}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\nSeeding failed:', error.code || '', error.message);
    process.exit(1);
  });
