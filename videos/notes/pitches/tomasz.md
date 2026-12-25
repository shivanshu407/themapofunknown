# Tomasz: seven pitches

I scroll past "what is dark matter". I stop for a sum that comes out the same both ways when the world doesn't, or for a proof I can't immediately fault.
So every pitch here contains one thing I had to check twice, and says out loud how sure we are of it.

Lines after `>` are voice-over, word for word. Lines in **bold capitals** are on screen. Square brackets are picture and sound.
Numbers marked (sum) are my arithmetic on entry figures. Numbers marked (run) I got by running the site's own code today, read only.

| | Title | Form | Length | Site feature it shows |
|---|---|---|---|---|
| 1 | Not Played Backwards | a live experiment you can repeat and get my exact number | 92 s | the particle experiment, the black band |
| 2 | Once | one strip of chart paper, seven marks | 90 s | "What would settle it", across seven entries |
| 3 | One of These Lines Is False | silent ink-on-paper puzzle | 50 s | the opening: your loop, the square, the fall |
| 4 | Undo Does Not Work | a bug tracker, read deadpan | 76 s | the four kinds of light, the answered nine, the theory box |
| 5 | Pull on the Chain | a tensile test, eel to black hole | 94 s | trails |
| 6 | A Balloon Beat a Planet | an argument between two voices | 92 s | a hollow light, "Where would you put your money?" |
| 7 | Nothing Is Happening | slow cinema about glass | 96 s | "You can help", trails out of one light |

---

## 1. NOT PLAYED BACKWARDS
**Style:** a live experiment with a result you can reproduce. Black dots on the site's cream paper, one magenta dot, no other colour. British woman, dry, unhurried.
**Length:** 92 s

**THE HOOK**
- Picture, frame 1: 300 black dots scattered over the whole tall frame. They are already moving. In two seconds all of them slide, jostle and pack themselves into the bottom-left corner of the box, and there we freeze it.
- First words on screen: **THIS IS NOT PLAYED BACKWARDS**
- First words spoken: "This is not played backwards."

It is a true claim and that is why it works. The gas was let out, every velocity was reversed, and the computer ran the same law forwards from there.

**The spine**
1. 0 to 21 s. The impossible thing, then how it was done.
> This is not played backwards.
> Three hundred particles, going home to the corner they came from. I let them out, then turned every one of them round. Same laws. Same speeds. All three hundred are back, to the last digit.
> You could not tell. Neither can the laws.

2. 21 to 41 s. Same run, one change. The camera goes into one dot until it fills the frame, the ruler beside it gains zeros, the dot moves by nothing you can see. **1 / 67,108,864 OF THE WIDTH OF THE BOX**. It turns magenta. The gas heads home. For the first few seconds it looks fine. Then the crowd loses its shape and the corner stays empty. Counter: **23 OF 300**.
> So why have you never seen it happen?
> Do it again, and move one particle. By one sixty-seven-millionth of the width of the box.
> [six seconds, no voice, only the ticks of dots touching]
> Twenty-three made it. By pure chance you would expect about twenty-three.

3. 41 to 54 s. Boltzmann's count, drawn as a rising line labelled HOW SPREAD OUT.
> That is how rare the way back is. Boltzmann counted. There are vastly more ways to be a mess than to be tidy, so tomorrow should be messier than today.

4. 54 to 66 s. **The turn.** Freeze the gas half way out. The line stops at a dot marked NOW. The right half draws itself upwards. Then the left half draws itself, and it goes up as well. A perfect V. Under it, in ink, the line that really happened, falling away to the left. Two pasts, one of them true.
> Now ask his sum about yesterday.
> [three seconds]
> It says yesterday was messier too. And it wasn't.

5. 66 to 77 s. **Where knowledge stops.**
> The usual repair is to assume that the universe began in astonishingly good order. No accepted theory says why it did.
   The site's black band rises over the box: **KNOWLEDGE STOPS HERE**.

6. 77 to 92 s. **The site.** Pull back. The box we have watched for a minute is the experiment inside the Arrow of Time entry, on a phone. A finger presses "Reverse, but nudge one particle by a hair". The page answers "23 particles of 300 made it back to the corner." Pull back again: the entry is one light on the slope, 152 years down.
> The box is here. Let them go, wait till they are spread, nudge one. You will get twenty-three as well.
> Then tell us why it all started in the corner.
   Last image: the empty dashed square in the corner of the box. **themapofunknown.vercel.app**

**Depth shown:** an experiment that is a real experiment, plus the line where it stops helping.

**Relies on:** `arrow-of-time`; a touch of `beginning`.
**Facts it hangs on**
- "The laws that govern everyday matter work equally well in reverse, as William Thomson pointed out in 1874."
- "There are vastly more ways to be a scrambled egg than a whole one, so disorder, or entropy, grows."
- "Counting explains why entropy should be higher tomorrow. The same argument, run backwards, says it should have been higher yesterday too, and it was not. The usual repair is to assume that the universe began in an astonishingly orderly state. No accepted theory says why it did."
- Site, experiment text: "The nudge is the smallest step the numbers allow: one 67-millionth of the width of the box." and "The laws run equally well both ways, so they cannot say why the universe itself started in the corner."

**How it is made:** the site's own `Gas` code drives every frame, with the box turned to stand upright. Nothing is animated by hand.
- (run) In a real browser, on the built page, first go: press Let go, wait for "Spread out.", press the nudge. It says 23 of 300. The first gas always starts from the same seed and the sums are whole numbers, so every viewer who does the same gets 23. It holds for the first go after opening the page; a second go starts a different gas. Caption: **your first go, once it has stopped by itself**. Without the nudge it is 300 of 300, exact.
- (run) The V is real as well. I stopped the gas at step 150, kept every position and speed, and gave each particle a random direction, which is what "knowing only how it looks" means. Run on, it spreads. Run back, it spreads. Both ends reach 0.96 to 0.97 of the maximum. The true past was 0.36. The script that shows both results is `/tmp/tomasz/gas.mjs`.
- Freeze the hook at step zero. Left running, the gas would burst out again, because the law has no idea it has arrived.
- Hook timing: the last 400 steps of the return, shown at about 200 steps a second. Only 20 dots are in the corner when they start.
- Sound: each contact is a soft wooden tick. Homecoming ends in one clean click. After the nudge it never resolves.

**The moment I send to a friend:** the left half of the V going up. Most of us had the arrow of time explained with a counting argument and nobody mentioned that the argument has no arrow. Second message, a minute later: "I got 23. What did you get?"

**The hostile expert:** "Loschmidt's paradox, 1876, solved by the past hypothesis. Also the weak force violates T." Already in it. The script names the repair and says it is an assumption, which is the open part. A small caption at beat 1 reads **the laws that govern everyday matter**, with a second at beat 5: **the weak force does tell them apart, slightly. It has nothing to do with eggs.** "It's a toy with rounded numbers." Yes, the page says so, and rounding to whole numbers is what makes the reversal exact.

---

## 2. ONCE
**Style:** one unbroken strip of chart-recorder paper, 90 seconds long, running up the tall frame. A pen draws everything. No cuts at all. American man, quiet, close to the microphone.
**Length:** 90 s

**THE HOOK**
- Picture, frame 1: graph paper filling the frame, a thick blue ink line dead flat, a steel pen. In the first second the pen kicks sideways one step and stays there.
- First words on screen: **SUNDAY 14 FEBRUARY 1982. ONCE.**
- First words spoken: "On a Sunday in 1982, this pen moved. Once."

**The spine**
1. 0 to 19 s. The empty laboratory.
> On a Sunday in 1982, this pen moved. Once.
> Nobody was in the room. The step was the size that a single magnetic pole would make, a north with no south. They built bigger detectors. One in London jumped, once. Then nothing.
   [the pen draws flat line for four seconds, year numbers passing: 1986, 1990, 2000, 2026]

2. 19 to 49 s. The paper keeps running and the marks change. Each mark is drawn by the same pen in its own hand: a coloured spectrum, a white field left blank, a single dot.
> As far as anyone can tell, a ball of lightning has had its light split into colours once.
> A sea that glows white from horizon to horizon has been sampled while it glowed. Once.
> In September 2026, almost a mile under South Dakota, one collision that the known backgrounds struggle to explain. The team is not claiming dark matter. They are waiting to see if it has company.

3. 49 to 60 s. The marks get bigger than the instrument. The pen draws one cell folding round another, labelled **mitochondria: one ancestor**. Then a small circle, blue.
> Two microbes merged, and every plant and animal came from it. That seems to have stuck once.
> Life. One example.

4. 60 to 68 s. **The idea.** The pen makes one dot. A ruler lays a line through it. Then another line, at another angle. Then forty, until the dot is a star.
> Through one point you can draw any line you like.

5. 68 to 82 s. **The site.** The blue ink line lifts off the paper, turns white and becomes a contour on the slope under water. Each mark is a light. We pass six of them and at three of them the heading opens, "What would settle it", with one phrase lit: "Two separate detectors recording the same passage". "A second capture with more instruments". "The same signal caught repeatedly".
> Every one of these has a page, and every page says what would settle it. For these, it keeps coming out much the same.
> Another one.

6. 82 to 90 s. **Where knowledge stops.** The camera tilts down to The Beginning, 2,376 years deep. The pen draws one last dot, and the paper runs on, blank, and runs out.
> There is one universe. We will have to manage without another.
   Last image: the torn end of the paper on black. **themapofunknown.vercel.app**

**Depth shown:** the "What would settle it" section, which every one of the 66 has, seen across five of the nine seas in fifteen seconds.

**Relies on:** `magnetic-monopoles`, `ball-lightning`, `milky-seas`, `dark-matter`, `complex-cells`, `are-we-alone`, `beginning`; the thought about odds comes from `weak-gravity`.
**Facts it hangs on**
- Monopoles: "On Sunday 14 February 1982, in an empty laboratory at Stanford, a chart recorder wired to a small superconducting loop drew one sudden step. It was the size a single magnetic pole would leave by passing through." "One in London jumped once in 1985. Nothing has followed." "Cabrera's step was never confirmed, and a mechanical jolt may have caused it."
- Ball lightning: "It **seems to be** the first spectrum ever taken of ball lightning." "One spectrum cannot say whether every report describes the same thing."
- Milky seas: "water sampled during one milky sea in 1985 held the luminous microbe". "That one sample, four decades old, is **nearly all** the direct evidence."
- Dark matter: "In September 2026 LUX-ZEPLIN reported a single energetic collision that its known backgrounds struggle to explain, at 2.6 sigma. A discovery, safe from flukes, needs 5. The team says plainly that it is not claiming dark matter". And under Who is working on it: "Collecting more data to see whether the odd event reported in 2026 has company."
- Complex cells: "The deal **seems to have** stuck only once, because all known mitochondria descend from one ancestor."
- Life: "We have one example of life, so nobody can say whether it is common or a fluke."
- Odds: "nobody has odds for universes."

**How it is made:** 2D canvas. One very tall drawing, about 1080 by 40,000 pixels, with a virtual camera moving down it at the speed of the paper. The pen is a real damped spring following a signal, so it overshoots and settles the way a pen does. Sound: motor hum, paper hiss, and the scratch of the nib generated from its speed. No music at all until the line becomes a contour, then the site's own sea.

**The moment I send to a friend:** the ruler through the single dot. I have sat in seminars about the Cabrera event and in seminars about the origin of life and never noticed they were the same seminar.

**The hostile expert:** "The monopole was a mechanical jolt." Caption on the paper, in pencil, beside the step: **never confirmed. A knock may have done it.** "Endosymbiosis happened more than once, look at chloroplasts." We say mitochondria on screen, and "seems to have stuck". "2.6 sigma is nothing." It is printed next to the dot, **2.6 sigma. A discovery needs 5.** "Anthropics 101." We never argue that life is rare or common. That is the whole point of the forty lines.

---

## 3. ONE OF THESE LINES IS FALSE
**Style:** no voice. Black ink written by an unseen hand on cream paper, with only pen sounds. A puzzle with a fair pause in it. This is a proof that breaks.
**Length:** 50 s

**THE HOOK**
- Picture, frame 1: a fat wobbly loop in wet ink, a perfect magenta square sitting inside it with all four corners on the line. Five numbered lines of proof below, the last one ending in a solid black QED box.
- First words on screen: **ONE OF THESE FIVE LINES IS FALSE**
- First words spoken: none. The first sound is a nib scratching the underline beneath FALSE.

**The spine**
1. 0 to 4 s. **CLAIM: every loop has a square on it. HERE IS THE PROOF.**
2. 4 to 17 s. The lines light up one at a time, each with its own tiny drawing.
   - **1. Every smooth loop has a square on it.**
   - **2. Any loop, however wild, is the limit of smoother and smoother ones.**
   - **3. So take those, with a square on each.**
   - **4. Their corners close in on four points of your loop.** (small: *pass to a subsequence if you must*)
   - **5. The limit of squares is a square. QED**
3. 17 to 23 s. **PAUSE HERE IF YOU WANT IT.** Six honest seconds. The nib taps the paper like someone thinking.
4. 23 to 32 s. Ticks go down the margin. Beside line 1: **Proved. In 2020, for a rectangle of any shape you like, with the geometry physicists use for position and momentum.** Lines 2, 3 and 4 get a tick each. The nib stops at 5.
5. 32 to 42 s. **Where knowledge stops.** The loop roughens, and the square on it shrinks. Rougher, smaller. Rougher, smaller. A dot. **FOUR CORNERS. ALL IN THE SAME PLACE.** The nib strikes out QED and mends line 5: *a square, **or a point***. **Nobody has shown it must not happen. Open since 1911.**
6. 42 to 50 s. **The site.** The paper turns out to be the opening sheet of the site: "Draw a loop." A loop is drawn, a square snaps on, the loop becomes a hole and we fall through it into the sea and land on the light marked Inscribed Square. Last words on screen, over dark water:
   **Every loop you can draw has one.**
   **If there is one without, no pen can draw it. You would have to think of it.**
   **themapofunknown.vercel.app**

**Depth shown:** the opening is a theorem with an open problem under it, and you fall through the exact spot where the proof fails.

**Relies on:** `inscribed-square`, and its trail to `arrow-of-time`.
**Facts it hangs on**
- "In 2020 Joshua Greene and Andrew Lobb went further: every smooth loop contains the corners of a rectangle of any shape you name, a square included."
- "These methods borrow the geometry that physicists use to describe position and momentum."
- "The obvious plan is to approximate a wild loop by smoother ones, find a square on each, and pass to the limit. It fails because the squares **may** shrink as the loops get rougher, and all four corners can fall onto one point. Nobody can yet rule that out."
- "No drawing could show it, since every loop a pen can draw is already covered."

**How it is made:** handwriting as stroked paths with a pressure curve, on the site's sheet colour. The loop and its square in the first and last beats come from the site's own square finder, so they are true. The shrinking in beat 5 is drawn by hand and captioned **what nobody can rule out**, because it is a possibility and nobody owns an example of it. (run) I put the Koch snowflake through the finder at five levels and it kept returning large squares, so do not fake a "result" there.
Do not promise that the site always finds the square. It sometimes says "That one was too sharp for the square-finder." The theorem says "has one", and so do we.

**The moment I send to a friend:** the pause. I send it with no comment except "which line".

**The hostile expert:** "The snowflake case is known." Correct, so the video never shows a snowflake as the open case. The entry says the theorem now covers it. "You need compactness and a subsequence for line 4." It is written on the line. "Line 5 is only false if the limit degenerates." Yes: as written it claims the limit is always a square, and that claim is false. The true repair, "a square or a point", is what the nib writes in at beat 5.

---

## 4. UNDO DOES NOT WORK
**Style:** bug reports filed against the universe. A plain monospaced issue tracker, charcoal on white, cursor and key clicks. American woman, completely flat, like the last hour of a Friday meeting. The issue number is the year somebody first asked.
**Length:** 76 s

**THE HOOK**
- Picture, frame 1: an egg broken in a black pan, huge. A mouse cursor over it. A small menu: *Undo* greyed out. The cursor clicks it three times.
- First words on screen: **#1874 UNDO DOES NOT WORK**, with a red label **OPEN, 152 YEARS**
- First words spoken: "Issue eighteen seventy-four. Undo does not work."

**The spine**
1. 0 to 10 s.
> Issue eighteen seventy-four. Undo does not work. The laws run fine in reverse. Eggs do not.
   *opened by W. Thomson*

2. 10 to 36 s. Tickets slap up the screen one per beat, each with one tiny animation beside it.
> Nineteen thirty-two. Two update rules for the same object. They contradict each other, and nothing says when to use which. All tests pass.
> Nineteen twenty-nine. Thirty-one hard-coded numbers. No comments.
> Nineteen forty-seven. Every particle of matter ships in three weights. The reporter asks, who ordered that.
> Nineteen thirty-three. About five sixths of the matter does not render.
   *opened by J. von Neumann / A. Eddington / I. Rabi / F. Zwicky*

3. 36 to 50 s. Scroll down and down. The numbers fall through zero and go negative.
> Minus three fifty. Animals have to shut down every day. Reason not documented.
   *opened by Aristotle*
   [a comment pops in under it, avatar: a chinstrap penguin]
> A penguin has posted a workaround. Four seconds at a time, ten thousand times a day.

4. 50 to 67 s. **The site, and where knowledge stops.** The label column fades from the tracker into dark water: each coloured label is now a light. Steady: **open**. Flickering: **evidence disputed**. Hollow: **may not be a bug**. Pink, rising: **fix submitted, in review**. Up on the island, nine with a date: **#1916 closed 2015**.
> There are sixty-six open. Nine are closed. A few are disputed, and for five of them the experts are not sure it is a bug.
> To be fair to the universe, it runs. It is the documentation that stops.
   The black band wipes up: **KNOWLEDGE STOPS HERE**

5. 67 to 76 s. The site's box "Leave your own theory", empty, cursor blinking.
> Some of these have been open for more than two thousand years. Comments are still on.
   Last image: the blinking cursor. **themapofunknown.vercel.app**

**Depth shown:** the four states a question can be in, the answered nine, and the theory box. It is the only pitch that teaches how the lights differ, and it does it with a joke the audience already knows.

**Relies on:** `arrow-of-time`, `measurement`, `constants`, `three-generations`, `dark-matter`, `sleep`; lights for `hubble-tension`, `weak-gravity`; answered: Gravitational Waves.
**Facts it hangs on**
- Measurement: "In 1932 John von Neumann wrote both rules into the same book. They contradict each other, and nothing in the theory says which events count as measurements. Its predictions have never failed."
- Constants: "**By one careful count**, particle physics and cosmology need 31 such numbers, and each has to be got by measuring." The caption keeps "by one careful count".
- Generations: "Isidor Rabi **is said to have** asked, 'Who ordered that?'" Caption: *attributed*.
- Dark matter: "there is about five times as much of it as of all the atoms put together", so about five sixths (sum).
- Sleep: "They nod off for no more than about four seconds at a time, over 10,000 times a day. Added together it comes to over eleven hours."
- Gravitational waves: asked 1916, answered 2015.
- Counts from the brief: 66 open, 9 answered, 3 disputed, 5 hollow, 2 pink. The pink label carries no names and no story.

**How it is made:** HTML and CSS, invented tracker, no resemblance to a real product's logo or layout. Each ticket is one screen tall for readability, never a dense list. Sound: mechanical keys, a mouse wheel, one dull notification bloop per ticket. On the word "Aristotle" the scroll wheel has been going for a full second and we hear it.

**The moment I send to a friend:** "All tests pass." That is the measurement problem in three words, and every physicist who ended up writing software will feel it in the spine. The penguin is for everyone else.

**The hostile expert:** "The universe is not a program." The script agrees: the universe runs, the documentation is ours. "Decoherence solves 1932." The entry: decoherence "does not choose". Our ticket says only that nothing tells you when to use which rule, and that is still true. "Dark matter might be modified gravity." The ticket is filed as a symptom, "does not render", and names no particle.

---

## 5. PULL ON THE CHAIN
**Style:** a materials test. Four steel links between an eel and the centre of a black hole, in a testing machine, and we put a load on each and read the dial. Every link is real, and each is a different kind of real. British man, workshop calm.
**Length:** 94 s

**THE HOOK**
- Picture, frame 1: a chain running straight down the tall frame. At the top an eel, alive, looped through the first link. At the bottom the last link goes over the edge of a black disc and does not come out.
- First words on screen: **FOUR LINKS. EEL TO BLACK HOLE.**
- First words spoken: "There are four links between this eel and the inside of a black hole. Let us pull on them."

**The spine**
1. 0 to 9 s. The machine clamps on. A dial marked MEASURED, CALCULATED, ARGUED.
> There are four links between this eel and the inside of a black hole. Let us pull on them.

2. 9 to 23 s. Link one. Dial goes to MEASURED and holds. A clean steel note.
> One. Eels react to the Earth's magnetic field. Put young ones in an artificial field, and they swim the way that would carry them along the Gulf Stream. That holds.

3. 23 to 46 s. Link two. The metal is thin, lit from inside, the shape of a robin's eye. The machine creaks. The dial shakes between MEASURED and ARGUED.
> Two. Nobody has agreed on the sensor. For robins the leading idea is in the eye, where light makes two electrons with entangled spins. In the laboratory it works, in a field about two hundred times stronger than the Earth's. It has never been shown guiding a bird.
> That one creaks.

4. 46 to 63 s. Link three. Perfect geometry, drawn in chalk line, weightless. Dial: CALCULATED.
> Three. A black hole should glow, from entangled pairs, one falling in and one getting out. If information escapes, some of those pairs seem to have to break. That is a calculation. No telescope has seen the glow.

5. 63 to 76 s. Link four goes over the edge. The dial has nothing to read. **Where knowledge stops.**
> Four. Whether anything comes back depends on what it met inside. A bounce might return it. An end of time would not.
   The needle falls off its pin. **KNOWLEDGE STOPS HERE**

6. 76 to 94 s. **The site.** The chain slackens into the magenta lines of the map. We follow the same four in the real sea: The Eel Nursery, The Animal Compass, Entanglement, Information Paradox, Black Hole Interiors, the sentence on each trail showing as we pass. Pull back until all 186 are lit at once.
> There are a hundred and eighty-six of these on the map, each with the reason written on it.
> And the one to test first needs a robin, and a cloudy night.
   Last image: the thin glowing link, one small bird asleep on it. **themapofunknown.vercel.app**

**Depth shown:** trails. This is the one feature that turns 66 articles into a map, and here a viewer sees that a trail is a claim you can lean on or not.

**Relies on:** `eels`, `animal-navigation`, `entanglement`, `information-paradox`, `black-hole-interiors`. I checked the path: four trails, and there is no shorter one.
**Facts it hangs on**
- Trail 1: "Young eels placed in artificial magnetic fields swim in the directions that would carry them along the Gulf Stream." Small caption: **that it leads adults to the Sargasso is not shown.**
- Trail 2: "**In the cryptochrome idea**, light creates two electrons whose spins start out entangled... physicists dispute whether the bird needs it or merely has it." Idea text: "seeing the effect has taken a field about 200 times stronger than the Earth's. It has never been shown guiding a bird."
- Trail 3: "If information does get out of a black hole, some of those links **seem to have to** break, or be shared in a way ordinary quantum rules forbid." Entry: "No telescope has seen the glow, so nature has not been consulted."
- Trail 4: "A bounce at the centre **might** return its record to the outside universe, while a true end of time **seems to** destroy it."
- The test: "silence only those in a wild bird on migration, and see whether it goes astray under cloud. For the quantum idea, alter cryptochrome 4 in robins and run the same test."

**How it is made:** three.js. Four links, four materials: forged steel, thin glowing glass, white chalk outline, and a link that is only its own shadow. Slow vertical camera, one unbroken descent. Each link has a pitch when struck: a bell, a cracked glass, a pure sine, then nothing.

**The moment I send to a friend:** "The thinnest link between an eel and a black hole is in the eye of a robin." Use it as the caption of the post.

**The hostile expert:** "Quantum biology hype." That is link two, and we are the ones who made it creak. "You switched from eels to robins." Said aloud: nobody has agreed on the sensor, and the idea is for robins. "Sharing the word entanglement does not connect a bird to Hawking radiation." Agreed, and the video never says that a bird tells us about black holes. It shows four separate claims, end to end, and how much weight each will take.

---

## 6. A BALLOON BEAT A PLANET
**Style:** an argument. Two voices, a British woman (A) and an American man (B), who like each other. Paper cut-out balloon, jumper and Earth. Two colours of caption, one for each. It is a real quarrel among physicists and neither side is a fool.
**Length:** 92 s

**THE HOOK**
- Picture, frame 1: a red paper balloon at the top, the curve of the entire Earth at the bottom, a scrap of white paper between them. In the first second the scrap leaps up and sticks to the balloon.
- First words on screen: **THE BALLOON WON**
- First words spoken: "This balloon just beat a planet."

**The spine**
1. 0 to 9 s.
> A: This balloon just beat a planet. A dusting of borrowed electrons, against the pull of the whole Earth.

2. 9 to 27 s. **A number you can feel in your thumb.** One magenta pixel, ringed so you can find it: **GRAVITY**. Beside it a blue bar starting at the bottom: **ELECTRIC PULL, SAME ATOM**. The screen starts scrolling up the bar, faster, until it is a blue blur.
> A: Inside a hydrogen atom it is worse. Say gravity is that one pixel. This is the electric pull, to scale, at sixty screens a second.
> A: You would reach the top in about twenty million billion times the age of the universe.

3. 27 to 70 s. The scroll stops. The argument.
> A: That needs explaining.
> B: Does it?
> A: The Higgs ought to be dragged up to the heaviest scale it can feel. It sits near the bottom. Something has to cancel to some thirty decimal places.
> B: A number is only unlikely if you know the odds. Nobody has odds for universes.
> A: Asking why numbers look odd gave us the mass of the charm quark before anyone had found one.
> B: Eddington did that with electricity. He got a hundred and thirty-six, from pure mathematics. It was measured nearer a hundred and thirty-seven, and he found a reason to add one.

4. 70 to 80 s. **Where knowledge stops.** The paper Earth and balloon between them, still.
> A: The collider was supposed to find whatever does the cancelling.
> B: And?
> A: None so far.
> B: Which settles nothing.
> A: No. It doesn't.

5. 80 to 92 s. **The site.** The scrap of paper drops into the sea and sinks to a light. This one is a hollow ring. **HOLLOW: EXPERTS DISAGREE ABOUT WHETHER IT IS THE RIGHT QUESTION**. The entry opens at "Where would you put your money?" and the four ideas roll past: **Supersymmetry. Leaking gravity. One universe of many. Nothing to explain.**
> A: Four answers, and you can back one. The last says there is nothing to explain.
> B: That one is mine.
   Last image: the four buttons, none pressed. The ring of the light turning slowly behind them. **themapofunknown.vercel.app**

**Depth shown:** a map that marks which of its own questions might be bad questions, and the leading ideas you can back.

**Relies on:** `weak-gravity`, `constants`.
**Facts it hangs on**
- "A dusting of borrowed electrons has just out-pulled the entire Earth. Inside a hydrogen atom the contest is even more lopsided: the electric pull between proton and electron beats their gravity by a factor of **about** 10³⁹."
- "effects that must cancel to **some** thirty decimal places are a clue"; "The Large Hadron Collider has found none."
- "a constant is only unlikely if you know the odds, and nobody has odds for universes. On that view the weakness is a measured fact and the search for its cause was a mistake." The entry names Sabine Hossenfelder on this side. The video names nobody living.
- "asking why numbers look odd has paid off before: it gave the mass of the charm quark before that particle was found."
- Eddington: "The answer was the whole number 136. When better measurements came out nearer 137, he found a reason to add one."
- "An empty search settles nothing, since a world with no new particles within reach is perfectly consistent."
- (sum) 10³⁹ pixels at 1,920 pixels a screen and 60 screens a second is about 2.8 × 10²⁶ years, or 2 × 10¹⁶ times 13.8 billion years. Twenty million billion. On screen: **about 10³⁹**.

**How it is made:** paper cut-out in 2D with real shadows and slight frame judder at 12 frames a second. The scrolling bar is the only smooth thing in the film, at a true 60 fps, and it carries a tick every screen so the speed is honest. The quarrel plays over the two of them as a balloon and a jumper; no faces. Sound: a squeak of rubber, paper rustle, and a rising whirr for the scroll that cuts to silence on "That needs explaining."

**The moment I send to a friend:** Eddington's added one, as an answer to the charm quark. It is the best naturalness debate I have heard in fifteen seconds and each side lands one.

**The hostile expert:** "The Earth is 6,000 kilometres of lever arm away, the balloon is a centimetre." That is why the number comes from the atom, where both forces act over the same distance and fall off the same way. "Ten to the thirty-nine is not the hierarchy problem." Correct, and A moves from the atom to the Higgs in so many words. "You straw-manned naturalness." or "You straw-manned the sceptics." I hope to get both.

---

## 7. NOTHING IS HAPPENING
**Style:** slow cinema. One locked shot of a black drop that does not fall. The film admits it. Then, without moving the camera, it goes somewhere enormous. A second British woman, lower and slower than the one in pitch 1. A clock ticks.
**Length:** 96 s

**THE HOOK**
- Picture, frame 1: a hammer half way through a black lump, shards hanging in the air, hard light. Cut on the crash to the same black stuff hanging from a glass funnel in total stillness.
- First words on screen: **HIT IT. IT SHATTERS.** then **WAIT. IT POURS.**
- First words spoken: "Hit it with a hammer and it shatters. Leave it alone and it pours."

**The spine**
1. 0 to 22 s.
> Hit it with a hammer and it shatters. Leave it alone and it pours.
> This is pitch. In Queensland a funnel of it has been dripping since 1930. By 2014, nine drops had fallen.
> This shot is in real time.
   [five seconds of nothing. The clock.]

2. 22 to 38 s. Two snapshots of molecules slide in either side of the funnel, one LIQUID, one GLASS. They swap places. You cannot tell which is which.
> Cool some liquids fast enough and they do something like this. The molecules slow by some fifteen powers of ten, and stop. Before and after look almost the same. Nothing you can see explains why.

3. 38 to 55 s. **Where knowledge stops.** A graph drawn on the glass of the display case. Two lines: DISORDER OF THE LIQUID, DISORDER OF THE CRYSTAL. The steeper one heads down to cross the other. The pen halts just before the crossing.
> In 1948 Walter Kauzmann followed the disorder down. Carry on, and the liquid ends up more orderly than its own crystal. Something must step in first. It always freezes up before anyone can see what.

4. 55 to 80 s. **The connection.** Push into the black drop. Inside is a landscape of valleys in contour lines, and a marble stuck half way down one of them. The marble becomes a point of light, and the valley floor below it, seen from above, is the contour drawing of a face.
> One picture of it is a country of valleys, with the liquid stuck in one. In 1982 John Hopfield used the same kind of country for something else. How a brain finds a face. It rolls into the valley where the face is kept.
> What traps the glass is, in that picture, what finds the memory.

5. 80 to 96 s. **The site.** The contours are the sea floor of the map. The light is Glass, with its three trails lit: The Arrow of Time, Memory, P versus NP. The entry scrolls to "You can help".
> You have been here about a minute. At that rate it is roughly a five-millionth of a drop.
> The tenth is expected this decade. There is a live camera.
   Last image: back to the locked shot. The drop. It has not fallen. The button under it reads "Take part". **themapofunknown.vercel.app**

**Depth shown:** "You can help", the strangest one of the sixteen, and three trails out of one light into time, mind and computing.

**Relies on:** `glass`, `memory`, trail to `p-vs-np` and `arrow-of-time`.
**Facts it hangs on**
- "a glass funnel of pitch has been dripping since 1930. Hit a lump of pitch with a hammer and it shatters... by 2014, nine drops had fallen."
- "Cool **some of them** fast enough and they thicken instead, their molecules slowing by some fifteen powers of ten, until they stop flowing. A snapshot of the molecules looks **almost** the same before and after, so nothing visible explains why they stopped."
- "Disorder falls as a liquid cools, and carried far enough the trend would leave it more orderly than its own crystal. Something must step in before that. The liquid always freezes up first, because the wait outgrows any experiment."
- Trail to Memory: "In 1982 John Hopfield modelled memory as a system that rolls into one of many valleys, borrowing the physics of magnets. **The same kind of** rugged landscape that traps a cooling liquid as glass is, **in that picture**, what lets a brain recall a face."
- Help: "Watch the live camera on the Queensland pitch funnel. The tenth drop is expected this decade."
- (sum) 84 years for nine drops is 9.3 years each, about 4.9 million minutes. Caption: **on the average so far.**

**How it is made:** three.js, one physically lit funnel under a bell jar, black pitch with a soft highlight. The shatter is a Voronoi break of the same mesh, so it is plainly the same object. The two snapshots are real output from a small simulation of disks at two temperatures. The valley country is drawn with the site's own contour code. Sound: hammer crack, then a wall clock and room tone. The clock stops when we go inside the drop, and starts again when we come out.

**The moment I send to a friend:** the marble in the valley becoming a face. Everybody on my course knew the pitch drop. Nobody told us the same landscape was sitting in the neuroscience building.

**The hostile expert:** "Church windows, here we go." We never say it, and a caption over the funnel says the opposite: **old windows are not sagging. One nanometre at most in a billion years.** "Pitch is not a structural glass." The line is "some liquids" and "something like this". "Real brains are not Hopfield nets." The line is "in that picture", and the entry on Memory says the seat of it is still disputed.

---

## Which two I would fight for
**1. Not Played Backwards.** It opens on something impossible that is true, the turn is one most graduates have never been shown, and the last line hands over an experiment that returns the same number on the viewer's own phone. A science short that is reproducible.
**2. Once.** Seven questions, one idea, no cuts, and it lands on the section of the site nobody else would think to film.

If the room wants a third from me, it is number 3, because it costs the least, needs no sound, and people will argue about it underneath.

## In the drawer, one line each
- **Sixty-Six Notes.** No words. Every open question played once as the site's own sonar ping, shallow to deep, high to low, hollow lights cracked, disputed ones trembling. Forty seconds, and it ends on eight notes almost at the same depth.
- **198,585,576,189.** An auditor checks Descartes's forged perfect number on an adding machine. Every entry balances except one: 22,021 has been written down as a prime, and it is 19 times 19 times 61. I checked the ledger and it does balance to the last digit if you believe the lie. Ends on GIMPS, where your computer can hunt for a real one.
