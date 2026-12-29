// The checks open the game with #test and steer it through this handle, see src/game/testing.ts.
declare const G: import('../src/game/testing.ts').Handle;
// Every element the checks look for exists, or the check should fail right there.
interface Document {
  querySelector(selectors: 'audio'): HTMLAudioElement;
  querySelector(selectors: '#vol'): HTMLInputElement;
  querySelectorAll(selectors: '.mate canvas'): NodeListOf<HTMLCanvasElement>;
  getElementById(id: 'vol' | 'gfx'): HTMLInputElement;
  querySelector(selectors: string): HTMLElement;
  getElementById(id: string): HTMLElement;
  querySelectorAll(selectors: string): NodeListOf<HTMLElement>;
}
interface Element {
  querySelector(selectors: 'canvas'): HTMLCanvasElement;
  querySelector(selectors: string): HTMLElement;
  querySelectorAll(selectors: string): NodeListOf<HTMLElement>;
}
