// The starting deck. Exercises and movements added in the app or admin live in the database, not here.
//
// Card: about, goal (sessions per week, off-season and in-season), foot (printed rule),
//   opposite (follows version A of that card with B, and B with A)
//   before (suggested on the day of these cards), easeIn (sessions to start lighter)
//   daily (short most days, light names the short version), arm (ask how the arm feels afterward), icon
//   list (one screen to read, with a clock), cue (ask for today's cue), auto (hands-free timers), recover (offer recovery afterward)
// Version (side): name, focus, hard (game-speed throwing), spare (never suggested), steps
// Movement: n name, d dose, note, t seconds, r timer rounds, sets tap boxes, counts [[key,label,max]],
//   num {label,unit,min,max,low} number to type in, call 'go' or 'cones' (the app calls each rep),
//   hidden (off the card, history kept), lift {sets,lo,hi,rest}, and one list of exercises:
//   choose (dropdown, do one), pick (tick 2-4) or items (checklist)
// A movement's history is filed under its id, which defaults to its name.
const shuffle={n:'Shuffle progression',d:'Down and back each',items:['Fielding position, L/R','Backhand, shuffle left','Forehand, shuffle right','Ready position to sprint','Lateral, hand in glove','Lateral to scap squeeze','Lateral to throw']}
const hops=['Funneling','Short hop, straight on','Short hop, backhand','Short hop, glove side']
const infield=focus=>[shuffle,{n:'Hands 1: no glove',d:'~5 each',items:hops},{n:'Hands 2: with glove',d:'~5 each',items:hops},{n:'Hands 3: glove to power position',d:'~5 each',items:hops},{n:'Choose your hop'},{n:'Fungos',d:'Rest of session',note:focus}]
// Drills need only a tee and a mirror, so they are the home workouts (A, C).
// Cage time (B, D) goes to moving balls. About 50-70 swings each, one round instead of two.
const bodyMoves=r=>({n:'Body moves',id:'activation',d:'2 min each, no ball',note:'In front of a mirror if you can.',t:120,r})
const activation={n:'Activation',d:'30 s each, no swings',t:30,r:['See saw','Half turn','Full turn']}
const tee=pick=>({n:'Tee',d:'10 swings each',note:'Start with Swing away, then pick 2–4 drills.',pick:['Swing away',...pick]})
const teeWarmup={n:'Tee warm-up',d:'10 swings'}
const rounds=(n,note='Third round is optional.')=>({n,d:'2–3 rounds × 5–8',sets:3,note})
const spot={n:'Hit your spot',d:'10 swings',note:'Pick a spot on the net. Count the hard ones that hit it. Beat last time.',id:'spot',counts:[['c','On target',10]]}
const challenge={n:'Challenge round',d:'5 swings',note:'Count hard line drives. Beat last time.',id:'ld',counts:[['c','Hard line drives',5]]}
const ladder={n:'Ladder',d:'3 min',t:180,note:'Two or three patterns. Quick and tall. This is a warm-up.',items:['Ickey shuffle','Lateral shuffle','1-in, 2-out','Crossover steps']}
const s30=(n,note)=>({n,d:'30 s',t:30,note}),sides=['Left','Right']
export const CARDS={
warmup:{name:'Warm-up',about:'Every day, before anything else',icon:'sun',list:1,sides:{'':{steps:[
  {n:'Raise',items:[['Jog, arm circles forward and back','2 passes'],['Jumping jacks','× 20'],['High knees, butt kicks, carioca','1 pass each']]},
  {n:'Mobility',items:[['Inchworm push-ups','× 5'],['World’s greatest stretch','5 / side'],['Reverse lunge with rotation','5 / side'],['Lateral lunge','6 / side'],['90/90 hip switches','× 8'],['Open books','6 / side'],['Knee-to-wall ankle rocks','8 / side']]},
  {n:'Activation',items:[['Glute bridge','× 10'],['Side plank','20 s / side'],['Scap push-ups','× 10']]},
  {n:'Arm care',items:[['Pull-aparts','× 12'],['Rows','× 12'],['External rotation at side','10 / arm'],['External rotation at 90°','8 / arm'],['D1 diagonal pattern','10 / arm'],['D2 diagonal pattern','10 / arm'],['Serratus wall slides','× 10']]},
  {n:'Speed',items:[['Pogo hops','2 × 10'],['A-skips','2 passes'],['Lateral bounds, stick landing','4 / side'],['Shuffle 3-5-7 to sprint','2 / direction'],['Crossover step, 10 yd sprint','2 / direction'],['Build-ups 70, 80, 90%','1 each']]}]}}},
throwing:{name:'Throwing',about:'5–7 days a week, mostly easy',icon:'ball',daily:1,light:'easy',arm:1,list:1,goal:{off:5,in:5},recover:1,sides:{
  easy:{name:'Easy throw',focus:'10–15 min to stay loose. Nothing hard.',steps:[
    s30('Wrist flips'),s30('Kneeling figure 8'),s30('Kneeling power position'),s30('Standing figure 8'),s30('Standing power position'),s30('Tempo arm swings'),
    {n:'Easy catch',d:'5–8 min',note:'Relaxed, comfortable distance. No long toss, no throwing for speed.'}]},
  full:{name:'Full throwing',focus:'Long toss and quick release',hard:1,steps:[
    s30('Wrist flips','Optional'),...['Kneeling figure 8','Kneeling power position','Standing figure 8','Standing power position','Tempo arm swings','Boxers','Jump backs','180s','Throw on run'].map(n=>s30(n)),
    {n:'Long toss progression',d:'Build out'},{n:'On top from 70′',d:'Pull in'},
    {n:'Quick feet, quick release',d:'20 s × 2',note:'Count your throws.',id:'qr',counts:[['a','Set 1 throws',99],['b','Set 2 throws',99]]},
    {n:'Position-specific movement',items:['Ground ball','Fly ball']}]}}},
speed:{name:'Speed',icon:'bolt',about:'Warm up first',easeIn:4,foot:'Walk back between reps. Full recovery. Stop if speed drops.',goal:{off:2,in:1},sides:{
  A:{focus:'First step and steals',steps:[ladder,
    {n:'Broad jump',d:'4 × 3',sets:4,note:'Stick the landing. Measure your best one.',id:'broad',num:{label:'Best jump in inches',unit:'in',min:40,max:150}},
    {n:'Box jump',d:'3 × 4',sets:3,note:'Step down, don’t jump down. No box? Do squat jumps.'},
    {n:'Lateral bounds',d:'3 × 6 / side',sets:3,note:'Stick each landing.'},
    {n:'10 yd starts',d:'4 reps',sets:4,call:'go'},
    {n:'Steal starts, 30 yd',d:'4 reps',sets:4,call:'go',note:'From your lead. React to the call.'},
    {n:'5-10-5',d:'4 reps',sets:4,note:'Start at the middle cone: 5 yards, 10 back, 5 through. Two each way. Film it from the middle cone and time your best.',id:'shuttle',num:{label:'Best time in seconds',unit:'s',min:3,max:9,low:1}}]},
  B:{focus:'Top speed and bases',steps:[ladder,
    {n:'Pogos',d:'3 × 15',sets:3,note:'Stiff ankles, quick off the ground.'},
    {n:'Single-leg hops',d:'3 × 4 / side',sets:3},
    {n:'30 yd fly',d:'4 reps',note:'20 build, 10 fast.',sets:4},
    {n:'Home to first',d:'3 reps',sets:3,call:'go',note:'Run through the bag.'},
    {n:'First to third',d:'2 reps',sets:2,note:'Round second hard. Set cones for the curve if you’re not on a field.'},
    {n:'Timed 60',d:'1 rep',note:'Every other week, when someone can time it.',id:'sixty',num:{label:'Time in seconds',unit:'s',min:5,max:12,low:1}}]}}},
agility:{name:'Agility',icon:'cone',about:'15 min, before catching or infield',before:['catching','infield'],goal:{off:2,in:1},sides:{'':{focus:'15 min of cuts and reactions',steps:[ladder,
  {n:'Figure 8',d:'4 reps',sets:4,note:'Two cones, 10 feet apart. Tight turns, both ways.'},
  {n:'Stop and go',d:'4 reps',sets:4,note:'Sprint 10 yards, stop in two steps, go again.'},
  {n:'Called cones',d:'6 reps',sets:6,call:'cones',note:'Four cones in a square, 5 yards from you. Number them 1 to 4.'},
  {n:'Ball reaction',d:'2 × 6',sets:2,note:'Tennis ball off a wall, underhand, and beat the second bounce. With a partner, they drop it.'}]}}},
strength:{name:'Strength',icon:'lift',opposite:'speed',about:'Rest 2–3 min on lifts 1–2',foot:'Top of range on every set? Add weight.',goal:{off:2,in:1},sides:{
  A:{focus:'Squat, press, row',steps:[
    {n:'Squat',d:'4 × 4–6',lift:{sets:4,lo:4,hi:6,rest:1},choose:['Back squat','Front squat','Goblet squat','Trap bar squat']},
    {n:'Chest press',d:'3 × 6–8',lift:{sets:3,lo:6,hi:8,rest:1},choose:['Barbell bench','DB bench','Incline DB bench','Machine press','Push-up']},
    {n:'Row',d:'3 × 8–10',lift:{sets:3,lo:8,hi:10},choose:['Barbell row','DB row','Cable row','Chest-supported row','Inverted row']},
    {n:'Single-leg squat',d:'3 × 6–8 / side',lift:{sets:3,lo:6,hi:8},choose:['Split squat','Bulgarian split squat','Step-up','Reverse lunge']},
    {n:'Anti-rotation core',d:'3 × 10 / side',lift:{sets:3,lo:10,hi:10},choose:['Pallof press','Half-kneeling Pallof press','Bear hold shoulder tap']},
    {n:'Hamstring curl',d:'3 × 4–6',note:'Lower slowly. Start with 2 sets the first week, because these make you sore.',lift:{sets:3,lo:4,hi:6},choose:['Nordic curl','Slider leg curl','Machine leg curl']},
    {n:'Calf raise',hidden:1,d:'3 × 10–15',lift:{sets:3,lo:10,hi:15},choose:['Standing calf raise','Single-leg calf raise','Seated calf raise']}]},
  B:{focus:'Hinge, pull, overhead',steps:[
    {n:'Med ball rotational throw',d:'3 × 5 / side',lift:{sets:3},choose:['Scoop toss','Shot put throw']},
    {n:'Hinge',d:'4 × 4–6',lift:{sets:4,lo:4,hi:6,rest:1},choose:['Trap bar deadlift','RDL','DB RDL']},
    {n:'Vertical pull',d:'3 × 6–8',lift:{sets:3,lo:6,hi:8,rest:1},choose:['Pull-up','Chin-up','Lat pulldown']},
    {n:'Overhead press',d:'3 × 6–8',lift:{sets:3,lo:6,hi:8},choose:['Landmine press','DB overhead press','Machine overhead press']},
    {n:'Hip extension',d:'3 × 8–10',lift:{sets:3,lo:8,hi:10},choose:['Hip thrust','Single-leg RDL']},
    {n:'Carry',d:'3 × 30 yd',lift:{sets:3},choose:['Farmer carry','Suitcase carry']}]}}},
hitting:{name:'Hitting',about:'5–7 days a week, mostly quick',icon:'bat',daily:1,light:'quick',cue:1,goal:{off:5,in:5},sides:{
  quick:{name:'Quick tee',focus:'10–15 min to stay loose, about 30 swings',steps:[activation,
    {...tee(['Bat path drill','Get on plane','Knob to knee','Flamingo','Hit pause drill']),note:'Swing away, then one drill.'},spot]},
  A:{focus:'Home tee: path and plane',steps:[bodyMoves(['Separation drill','Half turns','Full turns']),
    tee(['Bat path drill','Get on plane','Knob to knee','Crossover drill','Rock the baby']),
    {n:'Inside, middle, away',d:'5 swings each',note:'Move the tee: inside pitch out front, away pitch deeper.',items:['Inside','Middle','Away']},spot]},
  B:{focus:'Cage: build up speed',steps:[activation,teeWarmup,
    {n:'Toss drills',d:'10 swings each',note:'Pick one or two.',pick:['Soft toss','Slow feeder','Bounced ball','Changeup drill']},
    {...rounds('Overhand toss or feeder','Medium speed. Third round is optional.'),id:'overhand-toss'},{...rounds('Fast feeder','Go up in speed each round. Third round is optional.'),id:'machine'},challenge]},
  C:{focus:'Home tee: lower half and timing',steps:[bodyMoves(['Stride drill','Separation with resistance','Full turns with timing']),
    tee(['Flamingo','Hit pause drill','Paint stick drill','Knob to knee','Kabooom']),
    {n:'High and low',d:'5 swings each',note:'Move the tee, keep the same swing.',items:['High','Low']},spot]},
  D:{focus:'Cage: compete',steps:[activation,teeWarmup,
    rounds('Mixed toss','A thrower mixes speed and location. On the feeder, change speed each round.'),{...rounds('Fast feeder','Game speed. Third round is optional.'),id:'machine'},
    {n:'Situations',d:'3–5 swings each',items:['Two strikes','Runner on second, no outs: right side','Runner on third, one out: drive it deep','Hit and run']},challenge]}}},
catching:{name:'Catching',about:'45 min',icon:'mitt',arm:1,goal:{off:1,in:1},recover:1,sides:{
  A:{focus:'Receive and block',steps:[
    {n:'Receiving',d:'15 min',t:900,items:['Barehand short hops','Glove inside and outside','Glove high and low','Random: partner varies location, velocity']},
    {n:'Blocking',d:'20 min',t:1200,items:['Straight-on blocks','Lateral blocks','Block and recover','Random blocking']},
    {n:'Finisher',d:'10 min',t:600,items:['Randomized blocking, 5 balls. Repeat until clean.']}]},
  B:{focus:'Transfer, throw, situations',hard:1,steps:[
    {n:'Receiving warm-up',d:'5 min',t:300,items:['Glove straight-on','Receiving on the move']},
    {n:'Throwing',d:'15 min',t:900,id:'t2',items:['Glove-to-hand transfers','Quick feet, no ball','Catch, transfer, throw: vary locations','Throws to second, game speed'],counts:[['c','Throws to second',99]]},
    {n:'Game situations',d:'15 min',t:900,items:['Bunt coverage','Dropped third strike','Wild pitch / passed ball','Foul pop-ups']},
    {n:'Finisher',d:'10 min',t:600,items:['Catcher chaos: mix blocks, bunt, pop-up, throw']}]},
  solo:{name:'Catching solo',focus:'15 min when nobody can throw to you',spare:1,steps:[
    {n:'Blocking footwork',d:'3 × 6',sets:3,note:'Straight, left, right. Drop, block, recover to your feet.'},
    {n:'Glove-to-hand transfers',d:'3 × 10',sets:3},
    {n:'Throwing footwork, no ball',d:'3 × 5',sets:3},
    {n:'Wall receiving',d:'3 × 15',sets:3,note:'Tennis ball off a wall, barehand. Stick each one.'}]}}},
infield:{name:'Infield',about:'45 min',icon:'diamond',arm:1,cue:1,goal:{off:1,in:1},sides:{
  A:{focus:'Range and feet',steps:infield('Feet to the ball. Backhand, glove side, forehand, in-between hops.')},
  B:{focus:'Exchange and throws',hard:1,steps:infield('Get to the throwing position. Clean exchange, slow rolls, charges, throws to first.')},
  solo:{name:'Infield solo',focus:'15–20 min with a wall',spare:1,steps:[shuffle,
    {n:'Wall ball',d:'15 each',items:['Straight on','Backhand','Glove side','Short hops']},
    {n:'Glove-to-hand transfers',d:'3 × 10',sets:3},
    {n:'Slow roller footwork, no throw',d:'2 × 5',sets:2}]}}},
recovery:{name:'Recovery',icon:'moon',about:'5–8 min after throwing or catching',auto:1,foot:'Sleep 8–10 hours. Protein with every meal, drink water.',sides:{'':{steps:[
  {n:'Hip flexor stretch',d:'45 s / side',t:45,r:sides},{n:'90/90 hold',d:'45 s / side',t:45,r:sides},{n:'Deep squat hold, heels down',d:'60 s',t:60},
  {n:'Cross-body shoulder stretch',d:'30 s / side',t:30,r:sides},{n:'Open books',d:'6 / side',items:['Left','Right']},{n:'Easy walk',d:'5 min',t:300}]}}}}

export const STACK=Object.keys(CARDS).filter(c=>CARDS[c].goal)
// The order of a week's main workouts. Jumping and sprinting stay three days apart,
// and the squat day follows top speed, which already works the hamstrings.
export const WEEK=['speed','strength','catching','speed','strength','infield']
export const MAIN=[...new Set(WEEK)]

// YouTube videos by exercise or drill name. A link saved in the app or admin wins over these.
export const VIDEOS={
  'Back squat':'ultWZbUMPL8','Barbell bench':'CayG6UYqL8g','Bulgarian split squat':'3ttYrZNeUIs','Pallof press':'HXrLaqNIkTs','Nordic curl':'9XOaewLMMrs',
  'Scoop toss':'28SgOY6CgHo','Trap bar deadlift':'1jC_nqcSCp8','RDL':'qWb5Zr98B-M','DB RDL':'hQgFixeXdZo','Pull-up':'9yVGh3XbJ34','Landmine press':'H94pwr-7iN0',
  'Ickey shuffle':'CtrbzBSM1KU','Lateral shuffle':'-3kmbF30YYE','1-in, 2-out':'qdAzIaV0610','Crossover steps':'94QbG9xUrgs','Broad jump':'kJcfH1iovQQ','Box jump':'Joq5e3MguEQ','Lateral bounds':'Biqvx8sMuvs',
  'Pogos':'s_qM8NDHp1k','Single-leg hops':'_TQ1_LN63Ew','10 yd starts':'96qP8O0WEqw','Steal starts, 30 yd':'9VXZXbxAs10','5-10-5':'GZOo12gmVsQ',
  '30 yd fly':'29xcEcWtlvI','Home to first':'x3Qkp3QUczo','Stop and go':'6SHPKoZ7oUQ'
}
