// What the page itself provides before the game starts, see index.html, and the files the build inlines.
declare module '*.svg' {
  const markup: string;
  export default markup;
}
declare module '*.m4a' {
  const url: string;
  export default url;
}
declare const BODY: string;
type TextureKey = 'pFaces' | 'pS' | 'pR' | 'pC' | 'pP' | 'pL' | 'nR' | 'nS' | 'nP' | 'sky' | 'pQuill';
declare const TEX: Record<TextureKey, string>;
declare function showProgress(value: number, label?: string): void;
declare function noGraphics(): void;
declare function loadFailure(): void;
interface Window {
  // Pirsch analytics, once its script has arrived. Only the public site has it.
  pirsch?: (name: string, options?: object) => Promise<unknown> | undefined;
  // The handle of the browser checks, see game/testing.ts.
  G: import('./game/testing.ts').Handle;
}
