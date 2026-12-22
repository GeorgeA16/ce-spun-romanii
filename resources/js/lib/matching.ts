/**
 * Matches a typed guess against the answers of the current round.
 *
 * - case, diacritics and punctuation are ignored ("salata" = "Salată");
 * - linking and filler words are ignored ("salata cu conopida" =
 *   "Salată de conopidă", "e scump" = "Ce scump", "păi, mă culc" = "Se culcă");
 * - short forms are read in full ("n-am bani" = "Nu am bani", "nush" = "Nu știu");
 * - Romanian endings and verb forms are tolerated ("geamul" = "Geamurile",
 *   "ferestrele" = "Fereastră", "citește" = "Citesc", "iau" = "ia");
 * - regional words, slang and common English words count as their match
 *   ("barabule" = "Cartofi", "lovele" = "Bani", "pui crispy" = "Pui crocant"),
 *   see `lexicon.ts`;
 * - small typos are tolerated in longer words ("carotfi", "prosp");
 * - a shorter guess is accepted when it fits a single answer only
 *   ("conopida" = "Salată de conopidă"), otherwise the host is asked for more;
 * - a word or two more ("ia și mănâncă" = "Mănâncă!") or one differing word
 *   in a longer answer ("când mai vii" = "Când vii iar?") is accepted too;
 * - "nu" always counts: "nu mănâncă" is not "Mănâncă!".
 */

import {
    CONTRACTIONS,
    FILLER_WORDS,
    LINKING_WORDS,
    READ_AS,
    READ_TOGETHER,
    SAME_PHRASES,
} from './lexicon';

export type MatchableAnswer = {
    text: string;
    synonyms: string[];
};

export type MatchResult =
    | { type: 'correct'; index: number }
    | { type: 'already'; index: number }
    | { type: 'ambiguous' }
    | { type: 'wrong' };

/** A guess word must be at least this long to stand for a longer answer. */
const MIN_PARTIAL_WORD = 3;

/**
 * Words that say too little alone, compared by stem: "iau" does not stand
 * for "Iau în greutate", nor "fac gălăgie" for "Ce faci?".
 */
const LIGHT_WORDS = [
    'face',
    'da',
    'lua',
    'sta',
    'pune',
    'vrea',
    'pot',
    'merge',
    'uita',
];

const CONTRACTED = new RegExp(
    `(?<!\\p{L})(${Object.keys(CONTRACTIONS).join('|')})['’\`-](?=\\p{L})`,
    'gu',
);

/** Articles written after a hyphen: "boss-ul", "selfie-uri". */
const HYPHENATED_ENDING =
    /(?<=\p{L})-(ul|ului|urile|urilor|uri|ii|ilor)(?!\p{L})/gu;

export function normalize(text: string): string {
    return (
        text
            .normalize('NFC')
            // Old spelling: "mîncare", "pîine".
            .replace(/(?<=\p{L})î(?=\p{L})/gu, 'â')
            .normalize('NFD')
            .replace(/\p{M}/gu, '')
            .toLowerCase()
            .replace(
                CONTRACTED,
                (_, short: string) => `${CONTRACTIONS[short]} `,
            )
            .replace(HYPHENATED_ENDING, '$1')
            .replace(/\bwi\W?fi/g, 'wifi')
            .replace(/[^\p{L}\p{N}]+/gu, ' ')
            .trim()
    );
}

/**
 * Romanian endings, longest first: articles and plurals ("geamurile",
 * "geamul", "geam") and verb forms ("citesc", "citește", "citit").
 */
const ENDINGS = [
    'urilor',
    'urile',
    'eaza',
    'ului',
    'ilor',
    'elor',
    'iile',
    'este',
    'esti',
    'esc',
    'uri',
    'ile',
    'ele',
    'lor',
    'ezi',
    'ati',
    'iti',
    'ind',
    'and',
    'ez',
    'ul',
    'le',
    'ii',
    'ei',
    'ea',
    'ua',
    'im',
    'em',
    'am',
    'it',
    'at',
    'ut',
    'a',
    'e',
    'i',
    'u',
];

/** Verb endings of one conjugation: "citesc", "citește", "citit". */
const VERB_ENDINGS = [
    ['esc', 'este', 'esti', 'it', 'im', 'iti', 'ind'],
    ['ez', 'eaza', 'ezi', 'at', 'am', 'ati', 'and'],
    ['ut', 'em'],
];

/**
 * The word without its ending (at least 3 letters stay), the ending, and
 * how many letters were left before the vowel change.
 */
function splitStem(word: string): {
    root: string;
    ending: string;
    size: number;
    base: string;
} {
    const ending =
        ENDINGS.find(
            (end) => word.endsWith(end) && word.length - end.length >= 3,
        ) ?? '';

    const size = word.length - ending.length;
    const base = word.slice(0, size);

    // Vowel changes in the plural: "fereastra" / "ferestre", "poarta" / "porti".
    const root = base.replace(/ea/g, 'e').replace(/oa/g, 'o');

    return { root, ending, size, base };
}

export function stem(word: string): string {
    return splitStem(word).root;
}

/** Stems of the lexicon words, so their inflected forms are read too. */
const READ_AS_STEMS = (() => {
    const stems = new Map<string, string | null>();

    for (const [word, same] of READ_AS) {
        const root = stem(word);

        if (root.length >= 5 && !READ_AS.has(root)) {
            const known = stems.get(root);
            stems.set(
                root,
                known === undefined || known === same ? same : null,
            );
        }
    }

    return stems;
})();

/** A word as the lexicon reads it, and as it was typed. */
type Word = { word: string; spelled: string };

/** Articles a lexicon word can take: "bolidul", "tv-ul", "gaborii". */
/**
 * Articles of the lexicon words ("gaborul", "amicii", "lovelele",
 * "troleul"), each after the letter it follows, so a verb form is not
 * taken apart: "sala" is not "sal" + "-a" ("salut").
 */
const ARTICLES: [string, RegExp][] = [
    ['ului', /[^aou]$/],
    ['urile', /[^aou]$/],
    ['uri', /[^aou]$/],
    ['ilor', /[^aeiou]$/],
    ['ul', /[^aou]$/],
    ['ii', /[^aeiou]$/],
    ['le', /e$/],
    ['lor', /e$/],
    ['l', /[ue]$/],
    ['i', /[^aeiou]$/],
    ['a', /e$/],
];

function lookUp(spelled: string): string {
    const known = READ_AS.get(spelled);

    if (known !== undefined) {
        return known;
    }

    for (const [article, after] of ARTICLES) {
        const base = spelled.slice(0, -article.length);

        if (
            spelled.endsWith(article) &&
            base.length >= 2 &&
            after.test(base) &&
            READ_AS.has(base)
        ) {
            return READ_AS.get(base) as string;
        }
    }

    return READ_AS_STEMS.get(stem(spelled)) ?? spelled;
}

function readAs(spelled: string): Word[] {
    // "unui" stays a linking word, not "unu" + "-i".
    if (LINKING_WORDS.has(spelled) || FILLER_WORDS.has(spelled)) {
        return [{ word: spelled, spelled }];
    }

    return lookUp(spelled)
        .split(' ')
        .map((word) => ({ word, spelled }));
}

const TOGETHER = new RegExp(
    `(?<!\\p{L})(${Object.keys(READ_TOGETHER).join('|')})(?!\\p{L})`,
    'gu',
);

/** The words of a text that carry its meaning. */
function tokens(text: string): Word[] {
    const all = normalize(text)
        .replace(TOGETHER, (pair) => READ_TOGETHER[pair])
        .split(' ')
        .flatMap((spelled) => (spelled === '' ? [] : readAs(spelled)))
        .filter(({ word }) => !LINKING_WORDS.has(word));
    const meaningful = all.filter(({ word }) => !FILLER_WORDS.has(word));

    return meaningful.length > 0 ? meaningful : all;
}

/** The words of a text that carry its meaning, as the lexicon reads them. */
export function words(text: string): string[] {
    return tokens(text).map(({ word }) => word);
}

/**
 * The words, and the same words with a phrase said another way:
 * "dau telefon" is also read as "sun".
 */
function readings(list: Word[]): Word[][] {
    const result = [list];

    for (const [phrase, same] of SAME_PHRASES) {
        const used = new Set<number>();

        for (const part of phrase) {
            const at = list.findIndex(
                ({ word }, i) => !used.has(i) && stem(word) === stem(part),
            );

            if (at < 0) {
                break;
            }

            used.add(at);
        }

        if (used.size === phrase.length) {
            const rest = list.filter((_, i) => !used.has(i));
            const replaced = same.map((word) => ({ word, spelled: word }));
            result.push([...replaced, ...rest]);
        }
    }

    return result;
}

/** Edits between two words, a swap of neighbours counting as one. */
function distance(a: string, b: string): number {
    const rows: number[][] = [];

    for (let i = 0; i <= a.length; i++) {
        rows[i] = [i];

        for (let j = 1; j <= b.length; j++) {
            if (i === 0) {
                rows[i][j] = j;
                continue;
            }

            const change = a[i - 1] === b[j - 1] ? 0 : 1;
            rows[i][j] = Math.min(
                rows[i - 1][j] + 1,
                rows[i][j - 1] + 1,
                rows[i - 1][j - 1] + change,
            );

            if (
                i > 1 &&
                j > 1 &&
                a[i - 1] === b[j - 2] &&
                a[i - 2] === b[j - 1]
            ) {
                rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
            }
        }
    }

    return rows[a.length][b.length];
}

/**
 * A typo, not another word: the first letter right, one slip in a word of
 * 6 letters or more, two from 8 ("telefn", "carotfi"). Shorter words differ
 * from other real words by a single letter ("doare" / "doarme", "cană" /
 * "cântă", "pâine" / "câine"), so there only two swapped letters count.
 */
function isTypo(a: string, b: string): boolean {
    const shorter = Math.min(a.length, b.length);

    if (shorter < 4 || a[0] !== b[0]) {
        return false;
    }

    const edits = distance(a, b);

    // "pietonii" is not "prietenii": two edits only in long words.
    if (shorter >= 9) {
        return edits <= 2;
    }

    if (shorter >= 6) {
        return edits <= 1;
    }

    return isSwap(a, b);
}

/** The same letters, two neighbours swapped: "porsop" = "prosop". */
function isSwap(a: string, b: string): boolean {
    if (a.length !== b.length || a.length < 4 || a[0] !== b[0]) {
        return false;
    }

    let at = 0;

    while (at < a.length && a[at] === b[at]) {
        at++;
    }

    return (
        at < a.length - 1 &&
        a[at] === b[at + 1] &&
        a[at + 1] === b[at] &&
        a.slice(at + 2) === b.slice(at + 2)
    );
}

const VERB = new Set(VERB_ENDINGS.flat());

/**
 * Endings that go with "-ă" in a verb like "cântă": "cântăm", "cântând".
 * Not "-at" or "-ați": "bărbat" and "bărbați" are not "barbă".
 */
const FIRST_VERB = new Set(['am', 'and']);

/** Endings that make another word of a three-letter one ("măr", "mare"). */
const SHORT_ROOT_ENDINGS = new Set(['a', 'e', 'ea', 'ua', 'ei', 'ele']);

/** Endings before which "e" becomes "ea" and "o" becomes "oa". */
const OPENING_ENDINGS = new Set(['a', 'e']);

/**
 * Two words with the same stem are forms of one word, unless the stem is
 * short and the endings tell them apart: "mama" = "mame", "geamul" =
 * "geamurile" and "citit" = "citesc", but "gâtul" is not "gata", "copiez"
 * is not "copiii" and "cârnați" is not "carne".
 */
function sameStem(guess: string, word: string): boolean {
    // A word may end in letters that only look like an ending: "învăț" is
    // not "înv-" with "-ăț", so it is also tried whole, as "învață" is read.
    const guessSplits = [splitStem(guess), whole(guess)];
    const wordSplits = [splitStem(word), whole(word)];

    return guessSplits.some((a) =>
        wordSplits.some((b) => sameSplit(a, b, guess, word)),
    );
}

type Split = ReturnType<typeof splitStem>;

function whole(word: string): Split {
    const root = word.replace(/ea/g, 'e').replace(/oa/g, 'o');

    return { root, ending: '', size: word.length, base: word };
}

function sameSplit(a: Split, b: Split, guess: string, word: string): boolean {
    if (a.root !== b.root) {
        return false;
    }

    const size = Math.min(a.size, b.size);

    if (a.ending === '' || b.ending === '') {
        const [bare, other] = a.ending === '' ? [a, b] : [b, a];

        // The vowel opens only before "-ă" or "-e": "plec" = "pleacă",
        // but "gem" is not "geamurile".
        const vowels =
            bare.base === other.base || OPENING_ENDINGS.has(other.ending);

        // "măr" and "mare", "păr" and "pară", "gât" and "gata" differ.
        return vowels && (size > 3 || !SHORT_ROOT_ENDINGS.has(other.ending));
    }

    if (size >= 5) {
        return true;
    }

    const oneVerb = VERB_ENDINGS.some(
        (group) => group.includes(a.ending) && group.includes(b.ending),
    );

    if (oneVerb || distance(guess, word) <= 1) {
        return true;
    }

    if (size < 4) {
        return false;
    }

    // "ceartă" = "certăm": the "-ă" of a verb like "cântă".
    const endings = [a.ending, b.ending];

    if (endings.includes('a') && endings.some((end) => FIRST_VERB.has(end))) {
        return true;
    }

    return !VERB.has(a.ending) && !VERB.has(b.ending);
}

/** 0 for the same word, 1 for a close one, null when the words differ. */
function wordCost(guess: string, word: string): number | null {
    if (guess === word) {
        return 0;
    }

    if (sameStem(guess, word) || isTypo(guess, word)) {
        return 1;
    }

    // Two letters swapped before the ending: "carotfii" = "cartofi", but
    // not in a short stem: "pian" is not "pâine".
    const a = stem(guess);
    const b = stem(word);

    return a.length >= 5 && isSwap(a, b) ? 1 : null;
}

/**
 * How close two words are, as the lexicon reads them or as typed: "amicii"
 * is "prietenii" read by the lexicon, a little further than typed the same
 * way, and "loveel" is a typo of "lovele" as typed.
 */
function pairCost(guess: Word, term: Word): number | null {
    if (guess.spelled === term.spelled) {
        return 0;
    }

    const read = wordCost(guess.word, term.word);
    const typed = wordCost(guess.spelled, term.spelled);
    const throughLexicon =
        guess.spelled !== guess.word || term.spelled !== term.word;
    const viaRead = read === null ? null : read + (throughLexicon ? 0.5 : 0);

    if (viaRead === null || typed === null) {
        return viaRead ?? typed;
    }

    return Math.min(viaRead, typed);
}

/**
 * Pairs guess words with different words of the term, in any order, the
 * closest pairs first. Returns how many pairs were made and their total cost.
 */
function pairWords(guess: Word[], term: Word[]) {
    const pairs: { g: number; t: number; cost: number }[] = [];

    guess.forEach((word, g) =>
        term.forEach((candidate, t) => {
            const cost = pairCost(word, candidate);

            if (cost !== null) {
                pairs.push({ g, t, cost });
            }
        }),
    );

    pairs.sort((a, b) => a.cost - b.cost);

    const usedGuess = new Set<number>();
    const usedTerm = new Set<number>();
    let cost = 0;

    for (const pair of pairs) {
        if (!usedGuess.has(pair.g) && !usedTerm.has(pair.t)) {
            usedGuess.add(pair.g);
            usedTerm.add(pair.t);
            cost += pair.cost;
        }
    }

    return { paired: usedGuess.size, cost };
}

/**
 * Words a guess may add to an answer: one to a one-word answer ("ia și
 * mănâncă" = "Mănâncă!"), two to a longer one.
 */
function maxExtraWords(term: Word[]): number {
    return term.length === 1 ? 1 : 2;
}

/**
 * How well a guess fits a term, best first, or null when it does not fit:
 * 0. the same words;
 * 1. fewer words, all in the answer ("conopida" = "Salata de conopida");
 * 2. the whole answer plus a word or two ("ia si mananca" = "Mananca!");
 * 3. most of the words, at least two, one or so differing
 *    ("cand mai vii" = "Cand vii iar").
 */
function fit(
    guess: Word[],
    term: Word[],
    paired: number,
    cost: number,
): number | null {
    // "nu mananca" is the opposite of "Mananca!", whatever else matches.
    const negated = (list: Word[]) => list.some(({ word }) => word === 'nu');

    if (negated(guess) !== negated(term)) {
        return null;
    }

    if (paired === guess.length && paired === term.length) {
        return 0;
    }

    if (paired === guess.length) {
        const telling = guess.every(
            ({ word }) => word.length >= MIN_PARTIAL_WORD,
        );

        return telling && !light(guess) ? 1 : null;
    }

    if (paired === term.length) {
        // "Mă uit" takes "mă uit la accident", but "Ce faci?" does not take
        // "fac pe ocupatul": a light word must be typed as it is.
        const whole = !light(term) || cost === 0;

        return whole && guess.length - paired <= maxExtraWords(term) ? 2 : null;
    }

    const longest = Math.max(guess.length, term.length);

    return paired >= 2 && 3 * paired >= 2 * longest ? 3 : null;
}

const LIGHT_STEMS = new Set(LIGHT_WORDS.map(stem));

function light(list: Word[]): boolean {
    return list.every(({ word }) => LIGHT_STEMS.has(stem(word)));
}

type Candidate = { index: number; cost: number; fit: number };

/** Each answer text, read once: the same answers are checked at every guess. */
const termReadings = new Map<string, Word[][]>();

function readTerm(term: string): Word[][] {
    let result = termReadings.get(term);

    if (result === undefined) {
        result = readings(tokens(term));
        termReadings.set(term, result);
    }

    return result;
}

/** The answers the guess fits best: one, several (a tie) or none. */
function bestAnswers(guess: Word[], answers: MatchableAnswer[]) {
    const candidates: Candidate[] = [];
    const guesses = readings(guess);

    answers.forEach((answer, index) => {
        for (const term of [answer.text, ...answer.synonyms]) {
            for (const termWords of readTerm(term)) {
                for (const guessWords of guesses) {
                    if (termWords.length === 0) {
                        continue;
                    }

                    const { paired, cost } = pairWords(guessWords, termWords);
                    const termFit =
                        paired === 0
                            ? null
                            : fit(guessWords, termWords, paired, cost);

                    if (termFit !== null) {
                        candidates.push({ index, cost, fit: termFit });
                    }
                }
            }
        }
    });

    // A closer kind of fit always wins, then the closest spelling.
    const rank = (candidate: Candidate) => candidate.fit * 100 + candidate.cost;

    const best = Math.min(...candidates.map(rank));

    return new Set(
        candidates
            .filter((candidate) => rank(candidate) === best)
            .map((candidate) => candidate.index),
    );
}

export function matchGuess(
    guess: string,
    answers: MatchableAnswer[],
    revealed: ReadonlySet<number>,
): MatchResult {
    const guessWords = tokens(guess);

    if (guessWords.length === 0) {
        return { type: 'wrong' };
    }

    const winners = [...bestAnswers(guessWords, answers)];

    if (winners.length === 0) {
        return { type: 'wrong' };
    }

    if (winners.length > 1) {
        const allRevealed = winners.every((index) => revealed.has(index));

        return allRevealed
            ? { type: 'already', index: winners[0] }
            : { type: 'ambiguous' };
    }

    const [index] = winners;

    return revealed.has(index)
        ? { type: 'already', index }
        : { type: 'correct', index };
}
