import { Howl, Howler } from 'howler';
import { ref } from 'vue';

export function prefersReducedMotion(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const MUTE_KEY = 'csr-muted';

export const muted = ref(false);

type Sound = 'ding' | 'buzzer' | 'repeat' | 'tick';

let sounds: Record<Sound, Howl> | null = null;

/** Call once the page is in the browser. */
export function loadSounds(): void {
    sounds ??= {
        ding: new Howl({ src: ['/sounds/ding.wav'] }),
        buzzer: new Howl({ src: ['/sounds/buzzer.wav'], volume: 0.7 }),
        repeat: new Howl({ src: ['/sounds/repeat.wav'] }),
        tick: new Howl({ src: ['/sounds/tick.wav'], volume: 0.5 }),
    };
    setMuted(localStorage.getItem(MUTE_KEY) === '1');
}

export function setMuted(value: boolean): void {
    muted.value = value;
    Howler.mute(value);
    localStorage.setItem(MUTE_KEY, value ? '1' : '0');
}

export function playSound(name: Sound): void {
    sounds?.[name].play();
}
