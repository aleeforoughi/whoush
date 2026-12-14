/**
 * The waiting game's rules (owner, 2026-11-26: "when user hits the flashing cars they get points; also speed when increases it multiplies the points
 * gradually based on levels, level 1 1x, level 2 2x and on and on; each user has 2 lives each round; when lose shows game over and scoreboard of best
 * users and then user can restart"; 2026-11-28: "level ups are not maxed in 7x let it go up freely, every time faster and faster"). No top level and no
 * top speed: the road speeds up for as long as the run lasts. Pure; the game (components/wait-game.tsx) plays them, the studio keeps the scores
 * (studio/game.py).
 */
export const START_SPEED=30,RAMP=2.2;
/** Speed added per level: one level about every nine seconds of play, for as long as the run lasts. */
export const LEVEL_STEP=20;
export const BASE_POINTS=100,LIVES=2;
/**
 * Points for the road driven (owner, 2026-11-28: "points for miles drive as well but low, so user feel rewarded even without shooting"): one point at
 * the level's multiplier for every DRIVE_UNITS of road (about 2.5 a second on level 1; a second of road is always worth far less than a flashing car).
 */
export const DRIVE_UNITS=2;

/** The level at a cruising speed: 1 at the start, one more every LEVEL_STEP, without end. */
export const levelOf=(speed:number)=>Math.max(1,1+Math.floor((speed-START_SPEED)/LEVEL_STEP));
/** The points multiplier is the level: 1× on level 1, 2× on level 2, and on. */
export const multiplierOf=(level:number)=>Math.max(1,Math.floor(level));
/** What a flashing car is worth when it is hit at this level. */
export const pointsFor=(level:number)=>BASE_POINTS*multiplierOf(level);
/** Cruising speed after `played` seconds of play: it keeps rising. */
export const cruiseAt=(played:number)=>START_SPEED+Math.max(0,played)*RAMP;
/** The road's speed in world units a second at a cruising speed (5 at the start, 22 at 150). */
export const worldSpeed=(cruise:number)=>5+(cruise-30)/120*17;
/** Whole drive points for `units` of road at this level, and the road left over toward the next point. */
export const drivePoints=(units:number,level:number)=>{const n=Math.floor(Math.max(0,units)/DRIVE_UNITS);return {points:n*multiplierOf(level),left:Math.max(0,units)-n*DRIVE_UNITS};};

/** After a crash with a life left: back one level (the seconds of play that takes), never below the start. */
export const playedAfterCrash=(played:number)=>Math.max(0,played-LEVEL_STEP/RAMP);
/** Scores as people read them: 12,400. */
export const scoreText=(n:number)=>Math.max(0,Math.round(n)).toLocaleString("en-US");

/**
 * The most a run of `played` seconds can score, for the studio to refuse an impossible number: at most about one flashing car a second, all at the
 * multiplier the run reached, plus one car's worth of slack, plus the road at the run's top speed and multiplier.
 */
export const plausibleMax=(played:number)=>{const p=Math.max(0,played),c=cruiseAt(p),m=multiplierOf(levelOf(c));
 return Math.ceil(p*1.2+1)*BASE_POINTS*m+Math.ceil(p*worldSpeed(c)*m/DRIVE_UNITS);};

export type BoardRow={name:string;best:number;you?:boolean;/** The player's short id, "#0042". */tag?:string;/** Their profile picture, when the account has one. */pic?:string};
export type GameScores={you:{name:string;best:number;total:number;games:number;tag?:string;pic?:string};board:BoardRow[];rank?:number|null;newBest?:boolean};
/** Initials for an avatar without a picture: "Alee F." is "AF". */
export const initials=(name:string)=>name.split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]?.toUpperCase()??"").join("")||"?";
/** A player's own colour, fixed from their id: the same hue every time they appear. */
export const hueOf=(id:string)=>{let h=0;for(const ch of id)h=(h*31+ch.charCodeAt(0))%360;return h;};
