# The Anchorage — project context

A browser game. Third-person and first-person, on foot, on an alien planet.
Built as a gift for one specific player, not a commercial product. Optimise for
that player's experience, not for genre convention or feature count.

## What the game is

You are a surveyor. A colony fleet of nine ships and forty thousand sleepers is
already in flight with no confirmed destination — it launched early, deliberately,
so no committee could cancel it. Your job is to answer six questions about a
planet and transmit a recommendation.

**It is a mystery, not an action game** (decided 28 December 2026): walk, notice, work it out, choose.
Loom (tunes that open things), Myst (what happened here), The Alters (the you who chose otherwise).

The planet turns once in 88 days. The jungle burns to ash behind the dawn and grows back overnight, and
**it grows back whatever walked through it, people included**, a little less accurate each time. That is
why there are fresh boot prints on day-old ground. Nothing says this outright. The herd (`world/fauna.js`) are long-necked, mossy and slow, and six of their young are asleep at the fifth survey; the ashwaiters are plated and curl up. Both are sculpted by `tools/creatures/make.py` and loaded by `world/creatures.js`. The burn follows the
player slowly (about three minutes to reach him if he stands still, `climate.creepSeconds`) and is felt, never counted: no timer on screen.
**The player is a copy**, and does not know: `claude/the-whole-story.md` in the Project is the whole story. The planet
keeps one version of each person and replaces it after every burn. **When he burns there is no save point**: a turn
later he opens his eyes in the same place beside an empty suit, and one more letter of his ship's name is wrong.

**Above the ground everything comes back wrong; under it, things stay true** (31 December 2026). The ashwaiters dig in and let the fire go over, so they are never put back: the only thing here that is not a copy.
Nobody says so and nobody in the crew works it out. The first burrow is `game/burrow.js` (a closed room built under the hole; `S.below` while he is in it). They are never dangerous.
**The singing wall gets the tune wrong**, because it grew back, and so do the trees. Copying it fails. The true one is cut in the rock down the burrow, on three days, each a note further out than the last: he has to see that the oldest is the right one.
**What Ruiz was counting** (`game/pit.js`, a dug-out just before camp two, the fourth den): fires. Each leaves a line of ash in the ground, and he drove a peg for each, short or long to match: fourteen lines, thirteen pegs, and he could not find which he had missed.
The wall only goes back ten; the rest is in a glass tube of earth down the first burrow, and the pegs are in a tin at camp two. The fire he has no peg for is the one he was in (the second, between day 41 when he had the tune right and day 129 when he did not), and his
name is in the ash of it. Once it is right he counts all fourteen, the tune is heard once as it should be, and he stops for good. He never knew, and no caption says what it means. If `pit.fires` changes, `puzzles.test.js` says whether it can still be solved one way only.
**Demir's chairs** (`game/chair.js`, behind a door in the bank at camp three, the fifth den): his notch kept moving because the chair was left above ground and burned. He thought one of the others was doing it, kept ten wrong chairs as evidence with a tag on each saying
how many of four things were wrong, and shut an eleventh behind a second door that opens to whoever can tell it what his chair was like. It never changed, because it was under the ground, and he took that as proof. **That conclusion is wrong and nobody in the room says so.**
None of the ten is right, and going with what most of them have does not open it (`puzzles.test.js`). Then he can leave the good chair in the dark or carry it up, where it will burn: nothing tells him it is a choice. If he carries it up somebody sits down in it while he is not looking, and the shelter's report says which he did.
**Somebody has been leaving notes** (`game/ahead.js`): he thinks two people are ahead of him, one following the other, and wants to catch them up. It is him, every time. The last note is his own, and it is already on the nail. He says it is his writing and nothing says more.
**Six photographs** of the crew (`game/faces.js`, `assets/faces`, `tools/faces`): he puts a name to each on the crew's page in the logbook, and they are fixed three at a time. The people have to look ordinary and likeable
(Tyler on the first ones: "why do they all look insane?"); five have come back with one thing wrong and no caption ever says so. Okonkwo's was in the burrow, and is the only true one.
**Okonkwo is real** (`game/sleeper.js`, a second burrow just before camp four): she went down among the ashwaiters because it was the only place she could sleep, and died there, so she never burned. No ash on her; nobody says what that means.
She has the key to the supper lamp (`S.key`: nobody sits down to supper without it) and true prints of the other five, which then sit beside the wrong ones in the logbook. **What leads to the supper** is `game/road.js`: cups (six, five, four, each worse), bowls, four knocks and a gap, and the only dark on this world (`S.dusk`), with the tent alight in it.
**Nothing from Tyler and Charlie's real life goes in the game.** No puzzle here may be solved by repeating what the screen just showed.
**There are few of them** (Tyler, 1 January: "astronauts now appear too often"): one scripted meeting, three glimpses and one behind him in the whole walk. Do not add more.
**The figures are what is left of the Meridian crew**, put back eight hundred times, bent and unable to speak (`game/worn.js`); looked at, they fall to ash (except at supper, below). Some keep near him off the trail, and no caption ever mentions it. The crew saw
them too and said so in the logs. If the words say something is in a room, it is in the room. **And if he is told something, he must
already have seen or read the thing it rests on**: a caption never states a fact he has no way to know (`claude/story-check.md` in the Project).
**The camera is never taken from the player.** What matters waits to be seen, the jungle hushes first, and his
view narrows a little when he looks. **There is no minimap**: he should not know what is round the bend.
The chart (M) is a paper sheet inked in as he walks: only what he has walked or logged is ever on it. The one
exception is the way he did not take, which appears in another ink once the page he did not write is in the log.

**Each of the six surveys is worked out, not waited for** (`game/surveys.js`), and camps two, three and four keep their
logs locked until what is lying about in the camp has been read properly (`game/camps.js`). `puzzles.test.js` checks each
answer is the only one. While he is at one of these the burn comes slower and stops short. The trail divides **twice**
(`S.path`, `S.path2`; `game/parting.js` is the second). On three steep drops he slides (`player/slide.js`) and cannot climb back.

**Camp four is a supper, not a lock** (`game/supper.js`, in the tent of `game/tent.js`). It is about dread, not surprises. Do not add scares, knocking or talk to it, and nothing that could be funny:
Tyler had the helmets line, the spoon and the tally board taken out (31 December), and **only one of them ever comes in; the other three stay outside**. Six names are cut in the table, two struck out, and a place is laid at
Okonkwo's, who is dead. When he is well inside the flap falls shut, and there is no going out until it is over: if he walks at the door, somebody is standing on the other side of it. Once he sits **it holds him**
(`may`); the only thing ever offered is the thing to do now (wind the lamp, knock, get up), and if nothing is offered there is only watching. Lamp up, he sees the table; lamp down, daylight comes through the canvas and he
sees who is outside. The shadows outside **walk** (`worn.step`, drawn into `tent.js`), never slide. Four become three, and Raman (`supper.guest`) comes in through the flap, where he can be watched doing it, walks round the table, sits down next to him and **does what he does**, a moment late. The whole supper is short (about a minute and a half): Tyler found the long one dragged. The lamp goes again, and the three are in front of him, close to the cloth.
They count, one knock each, three of them from outside, and wait for his. Then the lamp goes, they are gone, and Okonkwo's shadow is on the door behind him; when he gets up she is there. That is the only loud thing in it.
In somebody else's place, that person's shadow comes round to it, and when the lamp is wound they are bent over him; then he gets up by himself.
Its sounds do not go through `duck` (nearly shut while the jungle is hushed): use `sound.play`. He says very little, in quotation marks, and is never answered. He also speaks to the first figure on the trail
(`traces.figures`) and the first one behind him, and is frightened when they go (`supper.startle`).

**Words stay with the thing they are about** (build 54). `S.held` stops his feet for a scene (the first figure, the first one behind him); `S.words` is 2 while he stands and listens to something he chose to look at
(E moves it on: `traces.goOn`), 1 while he only slows. The first person he meets has a script of their own (`traces.figures[0].meet`). Looking about is never taken away. Ruiz counts under the ground (`tools/voice/under.py`), stops when
he is near, and starts again from one. The number in the corner turns orange and red at `climate.feel`, and he says so at the same two marks. Boulders, logs and tents are solid (`world/solid.js`), and nothing solid may stand on the trodden line (`jungle.offTheTrail`, `floor.toLane`). It is 11 degrees under the ground whatever is going on above.

**The tents tell it** and nothing adds it up: one for all six at camp one, a small second one at two, three with their doors turned from each other at three, then a mess tent, then a hut for one.

**The crew never work it out.** Each recording has one wrong thing in it, said in passing, and they draw the wrong conclusion (a joke, no sleep, each other). Only Lindqvist
tested it, and only the last record says so, long after the fire. No recording states the rule or wonders who is the original. If a log's words change, press the voice again (`tools/voice/crew.py`).
**Raman's drawings** (`assets/drawings`, `tools/drawings`) are of a real place, the trail just below camp four.

**Any hole will save him** (build 63, `game/shelter.js`, `config.under_fire`): if the fire comes while he is in one it goes over, he cannot climb out until it has, and then it all grows back in front of him. Nowhere else will.
**The fire catches him once** (`game/crossing.js`), at the foot of the long drop, with a hole beside the trail (`config.hollow`). If he gets in, it goes over him; if he stays out, he burns like anywhere else. Then it is black
in every direction, and then it all grows back round him in about a minute, and a person with it. **The report in the shelter says
what this player really did** (`game/mirror.js` counts it), except the turnings, and he cannot leave without reading it. When the
world is finished his walk is kept in the browser, and next time the prints on the trail are his. Growing back only ever follows a
burn: in camp five it is Vantaa, what is left of her, who puts down the third cup. Captions do not explain what he can see for himself.

**The first stretch only lets him notice.** Nothing said before the two paths join tells him what to conclude, and his ship's name is not on a heel until then.
Twice he stops and writes down what he makes of it (`game/notes.js`): the second page states the rule in full, and he does not see that it is about him.
**On a computer** left and right turn him, and whatever E would look at can be clicked where it stands (`ui/click.js`). The tags, switches and wheels in camps two, three and four are worked by hand in the world; the page E opens is the other way to do the same thing, and both use one state.
Anything the crew wrote in the world is in a hand (`world/hand.js`), never a typeface.

**The ending is about one person** (build 59). The report is written on the ship, not at the shelter, and asks whether he would bring *them* here: whoever recorded the message, whose last line is read out of
`fleetTransmission`, never written out again. Once he has read the other file the fire comes in earnest (`game/last.js`, `clock.rush`), a little faster than a walk. He can make it to the ship, or go down a third burrow and lie
still beside what is down there while it goes over (`S.did.waited`). When he comes up it has all burned, it grows back, the ship's name has another letter wrong, and there are fresh prints going to it. Only then is there a
fourth thing to write: bring them, and go under when it burns. The message plays again over the pod as he leaves, and what is said after it is the choice. If he went under there are two suits on the hooks. **Nobody says who the other one is.**

There are to be **four planets**, each with its own mystery and its own ending. What joins them: when he
leaves this one, the other him may have come along.

Two hundred years ago the survey ship *Meridian* did this same job here. Their
camps run west along the trail, ahead of you, and following them is how you
recover findings the clock took from you. Their story is the spine: five graves for six crew (four he can find: Demir's is under the radiation survey, and Okonkwo's marker is down where she lies), logs that show a
decline nobody in them noticed, and a reveal that recontextualises the ending.

## Design invariants — do not change these without being asked

1. **No countdown, and time never takes a place away.** The burn creeps up if he dawdles and can kill him,
   but dying loses him nothing he has found. Choices are what take things away: at a fork the way not taken
   closes behind him for good, and the planet lets him find out what the other him did there.
2. **The player is told where the six sites are. The player is not told where the
   graves or the sixth camp are.** Orbital survey gave them the manifest; it did
   not give them the story. Never add markers for story content.
3. **Prose lives in `content/story.json`, never in code.** The person building
   this is the writer. She must be able to edit every word without touching a
   `.js` file.
4. **The message from the fleet is finished** (28 December 2026). Its words stay exactly as they are
   unless the author asks. Nothing on screen may suggest that any part of the game is a stand-in.
5. **Naming is the emotional engine.** The player names the planet and every site
   they survey, and those names persist into the logbook, the chart, and the
   ending text. Never replace a player-given name with a generated one.
6. **Knowledge gates, not gear gates.** The player never finds a better suit.
   Progress comes from learning how the world works.

## Code constraints

- Three.js r128 from CDN. `CapsuleGeometry`, `OrbitControls`, and
  `BufferGeometryUtils` are **not** available in this build — do not use them.
- No build step, no bundler, no transpiler. The project is a folder of static
  files that ship exactly as written. ES modules via `<script type="module">`
  are the module system.
- It will NOT run from `file://` — ES module imports and `fetch()` of the
  content JSON both require an http origin. It runs by being served. GitHub
  Pages serves `main` at root, so the live build is always
  https://wtlangdon-design.github.io/anchorage/ and every push redeploys it.
- No framework. No bundler. The person deploying this is non-technical and works
  from a Chromebook.
- Every tunable number lives in `content/config.json`. If you find yourself typing
  a magic number into a `.js` file, it belongs in config instead.
- Target 60 fps on integrated graphics. Keep the automatic quality-downgrade path
  (drop shadows, halve grass, drop pixel ratio) working.

## Tone

Restrained. Nothing in this game explains its own emotional content. When a
strider falls behind the herd and dies, no text comments on it. When the player
finds the fifth grave, the contradiction is stated once, flatly, and never
underlined. Trust the player.

Reference: *Outer Wilds* for knowledge-gated progression, *Return of the Obra
Dinn* for assembling a crew's fate from fragments. Not *No Man's Sky* — procedural
breadth is explicitly not the goal.

## Working agreement

- Change one module at a time. Run the tests before and after.
- If a change would alter the pacing (any number in `config.json` affecting
  distance, speed, or the dawn line), run `npm run balance` and paste the output
  in your summary.
- Do not refactor a module you were not asked to touch.
- When you finish a task, state plainly what you did not do.

## Structure and running

The game is a folder of static ES modules — no build step. `index.html` at the
repo root is the entry point; it loads Three.js r128 from the CDN and then
`src/main.js` as a module, which `fetch()`es the two content files. Because of
those imports and fetches it must be **served over http**, never opened from
`file://`. GitHub Pages serves `main` from root, so the live build is
https://wtlangdon-design.github.io/anchorage/ and every push redeploys it. To
run it locally, serve the folder with any static server and open `index.html`.

The single-file reference build is kept as `anchorage-reference.html` — it is the
canonical behaviour. The modules were ported from it with zero behaviour change.

```
src/
  main.js            bootstrap + game loop + wiring; owns the PRNG consumption order
  world/  noise climate terrain floor grass jungle plants creatures air fire lamp fauna props sky lens sound textures hand solid
  player/ rig gloves grime gait controller slide suit
  game/   manifest story traces gates discs homeward camp camps supper tent burrow shelter sleeper pit chair road ahead faces surveys parting lamps crossing last worn notes mirror save clock
  ui/     hud compass minimap chart panels opening craft disc touch keys click
content/  config.json (all numbers)   story.json (all prose, and the opening film's shot list)
assets/   textures/, plants/ and things/ — photo-scanned, Poly Haven, CC0 (cut down by tools/plants/make.py and things.py)
test/     climate.test.js gait.test.js manifest.test.js balance.js
```

The whole world is generated from one seeded PRNG (`content/config.json` →
`terrain.noiseSeed`). It is consumed in a fixed order at load time, orchestrated
entirely by `main.js`; see the header comment there. Do not give a module its own
generator — that silently changes the world.

## Tests

- `npm test` — runs `climate`, `gait`, and `manifest` (pure logic, no browser).
- `npm run balance` — walks the world and checks he can reach everything, and that the fork is a choice; run it after any change to a number
  in `config.json` that affects distance, speed, or the dawn line, and paste the
  output in your summary.
