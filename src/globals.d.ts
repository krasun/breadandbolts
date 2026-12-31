// What the page itself provides before the game starts, see index.html, and the files the build inlines.
declare module '*.svg' {
  const markup: string;
  export default markup;
}
declare module '*.m4a' {
  const url: string;
  export default url;
}
// True in the workers that shape the world, which draw nothing.
declare const SHAPER: boolean;
declare const BODY: string;
type TextureKey = 'pFaces' | 'pS' | 'pR' | 'pP' | 'pL' | 'nR' | 'nS' | 'nP' | 'sky' | 'pQuill';
declare const TEX: Record<TextureKey, string>;
declare function showProgress(value: number, label?: string): void;
declare function noGraphics(): void;
declare function loadFailure(): void;
// The worlds and models the site keeps in the browser, see shelf.ts: read all three parts, or drop everything.
declare function stored(kind: 'worlds' | 'models', shelf: [version: string, place: string], keys?: boolean): Promise<{role: string}[] | null>;
declare function forgetStored(): void;
// Gets a place ready ahead of a visit: its pictures, and with shape its world. The pictures are not waited for.
declare function prepare(place: '' | 'mountain-gates' | 'ship' | 'arena' | 'home', shape: boolean): Promise<void>;
// Sets the loading screen for a place: its picture and, for a newcomer, its mission. TOLD: since when the mission can be read.
declare function dress(place: string): boolean;
declare const TOLD: number;
declare function practiceKey(): string;
declare function practices(): number;
declare const SITE: object | undefined;
// The workers that shape the world, or nothing where they cannot run.
declare let CREW: {workers: Worker[]; news: {role: string}[]; hear: ((news: {role: string})=>void) | null; done?: boolean} | undefined;
interface Window {
  // Pirsch analytics, once its script has arrived. Only the public site has it.
  pirsch?: (name: string, options?: object) => Promise<unknown> | undefined;
  // The handle of the browser checks, see game/testing.ts.
  G: import('./game/testing.ts').Handle;
}
