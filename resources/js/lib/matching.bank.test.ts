import { describe, expect, it } from 'vite-plus/test';
import bank from '../../../database/data/intrebari.json';
import { matchGuess, type MatchableAnswer } from './matching';

/**
 * The matching rules checked on the real question bank: every answer is
 * found by its own text and synonyms, also typed without diacritics or in
 * capitals, and the guesses players really type find the right answer.
 */

type Question = {
    id: number;
    intrebare: string;
    raspunsuri: { text: string; sinonime: string[] }[];
};

const questions = bank as Question[];
const none = new Set<number>();

function answersOf(question: Question): MatchableAnswer[] {
    return question.raspunsuri.map((answer) => ({
        text: answer.text,
        synonyms: answer.sinonime,
    }));
}

const withoutDiacritics = (text: string) =>
    text.normalize('NFD').replace(/\p{M}/gu, '');

/** Each answer, by every form of it the bank has, written as `write` does. */
function failuresOf(write: (text: string) => string): string[] {
    const failures: string[] = [];

    for (const question of questions) {
        const list = answersOf(question);

        list.forEach((answer, index) => {
            for (const term of [answer.text, ...answer.synonyms]) {
                const result = matchGuess(write(term), list, none);

                if (result.type !== 'correct' || result.index !== index) {
                    failures.push(`#${question.id} "${term}"`);
                }
            }
        });
    }

    return failures;
}

/** A pass over the whole bank takes a few seconds. */
const SLOW = 30_000;

describe('the question bank', () => {
    it(
        'finds every answer by its own text and synonyms',
        () => {
            expect(failuresOf((text) => text)).toEqual([]);
        },
        SLOW,
    );

    it(
        'finds them typed without diacritics',
        () => {
            expect(failuresOf(withoutDiacritics)).toEqual([]);
        },
        SLOW,
    );

    it(
        'finds them typed in capitals',
        () => {
            expect(failuresOf((text) => text.toUpperCase())).toEqual([]);
        },
        SLOW,
    );
});

/**
 * What a player types, and the answer it must find: null when it is wrong,
 * '?' when the host must ask for more.
 */
const CASES: [number, string, string | null][] = [
    // the example from the developer: the meaning, not the words
    [482, 'Nu am bani', 'Nu-mi permit'],
    [482, 'n-am bani', 'Nu-mi permit'],
    [482, 'nam bani', 'Nu-mi permit'],
    [482, 'nu îmi permit', 'Nu-mi permit'],
    [482, 'e prea scump', 'Mamă, ce scump'],
    [482, 'vai ce scump', 'Mamă, ce scump'],
    [482, 'e jaf', 'E jaf'],
    [482, 'ne jupoaie', 'E jaf'],
    [482, 'pe vremea lui ceausescu', 'Pe vremea lui Ceaușescu'],
    [482, 'nu-l cumpăr', 'Nu cumpăr'],
    [482, 'mă mai gândesc', 'Mă gândesc'],

    // short forms, fillers and pronouns
    [132, 'nu-i nimic', 'Nu-i nimic'],
    [132, 'nu e nimic', 'Nu-i nimic'],
    [132, 'gata, nu mai plânge', 'Nu plânge'],
    [5, 's-a stricat mașina', 'Probleme cu mașina'],
    [5, 'n-a sunat alarma', 'Nu a sunat alarma'],
    [5, 'am adormit', 'Nu a sunat alarma'],
    [17, 'păi cred că dorm', 'Dorm'],
    [3, 'eu zic că beau cafea', 'Beau cafea'],
    [3, 'beau o cafeluță', 'Beau cafea'],
    [3, 'mă spăl pe dinți', 'Mă spăl pe față și pe dinți'],
    [29, 'mă duc la biserică', 'Merg la biserică'],
    [43, 'se bagă în față', 'Se bagă în față'],
    [43, 'sar peste rând', 'Se bagă în față'],
    [129, 'ai slăbit mult', 'Ai slăbit'],
    [129, 'ți-e foame', 'Ți-e foame?'],
    [129, 'când te însori', 'Să te însori'],
    [129, 'când mai vii', 'Când vii iar?'],
    [499, 'n-am nimic', 'Nu e nimic'],
    [499, 'nimic', 'Nimic'],
    [499, 'las-o baltă', 'Lasă'],
    [499, 'fă cum vrei', 'Fă ce vrei'],
    [499, 'nu mai contează', 'Nu mai conta'],

    // regional words
    [65, 'barabule prăjite', 'Cartofi prăjiți'],
    [65, 'crumpene', 'Cartofi prăjiți'],
    [108, 'pită', 'Pâine'],
    [77, 'curechi murat', 'Varză'],
    [12, 'lubeniță', 'Pepene'],
    [12, 'harbuz', 'Pepene'],
    [23, 'mititei', 'Mici'],
    [38, 'păpușoi fiert', 'Porumb fiert'],
    [38, 'cucuruz', 'Porumb fiert'],
    [27, 'tomate', 'Roșii'],
    [27, 'paradaise', 'Roșii'],
    [24, 'pălincă', 'Țuică'],
    [24, 'horincă', 'Țuică'],
    [4, 'mâță', 'Pisică'],
    [50, 'beci', 'Pivniță'],
    [8, 'colțuni', 'Șosete'],

    // slang
    [1, 'lovele', 'Bani'],
    [1, 'biștari', 'Bani'],
    [522, 'parale', 'Bani'],
    [275, 'gaborii', 'Poliția'],
    [275, 'sticleții', 'Poliția'],
    [204, 'e criță', 'A băut'],
    [204, 'e pilit', 'A băut'],
    [3, 'halesc', 'Mănânc'],
    [3, 'înfulec ceva', 'Mănânc'],
    [9, 'pileala', 'Băutura'],
    [5, 'plozii la școală', 'Dus copiii la școală'],

    // English words
    [65, 'fries', 'Cartofi prăjiți'],
    [65, 'pui crispy', 'Pui crocant'],
    [65, 'crispy chicken', 'Pui crocant'],
    [15, 'phone-ul', 'Telefonul'],
    [15, 'smartphone-ul', 'Telefonul'],
    [100, 'boss-ul', 'Șeful'],
    [100, 'meetingurile', 'Ședințele'],
    [21, 'coffee', 'Cafea'],
    [24, 'beer', 'Bere'],
    [105, 'selfie-uri', 'Selfie-uri'],
    [91, 'verific wi-fi-ul', 'Verific Wi-Fi-ul'],
    [91, 'parola de la wifi', 'Verific Wi-Fi-ul'],

    // verb forms
    [106, 'citește', 'Citesc'],
    [106, 'citim', 'Citesc'],
    [106, 'citit', 'Citesc'],
    [29, 'gătește', 'Gătesc'],
    [29, 'gătim', 'Gătesc'],
    [17, 'am dormit', 'Dorm'],
    [17, 'doarme', 'Dorm'],
    [139, 'doarme', 'Dorm'],
    [139, 'ascult muzică', 'Ascultă muzică'],
    [3, 'mănâncă', 'Mănânc'],
    [3, 'mâncăm', 'Mănânc'],
    [32, 'ia o pastilă', 'Iau o pastilă'],
    [174, 'înjurăm', 'Mă plâng'],

    // the same thing said another way
    [109, 'dau un telefon', 'Sun pe cineva'],
    [109, 'dau un telefon unui prieten', 'Sun pe cineva'],
    [402, 'îi dau un telefon', 'Sun'],
    [29, 'fac de mâncare', 'Gătesc'],
    [29, 'fac mâncare', 'Gătesc'],
    [130, 'ce ați făcut de mâncare', 'Ce ai gătit?'],
    [3, 'iau masa', 'Mănânc'],
    [17, 'trag un pui de somn', 'Dorm'],
    [17, 'fac nani', 'Dorm'],
    [17, 'fac curat', 'Fac curățenie'],
    [37, 'fac o plimbare', 'Mă plimb'],

    // endings, plurals, articles
    [64, 'geamul', 'Geamurile'],
    [64, 'ferestrele', 'Geamurile'],
    [15, 'cheia', 'Cheile'],
    [27, 'cartoful', 'Cartofi'],
    [33, 'copilul', 'Copiii'],
    [33, 'copiii', 'Copiii'],
    [4, 'găinile', 'Găină'],
    [4, 'oile', 'Oaie'],
    [4, 'caii', 'Cal'],

    // typos
    [65, 'carotfi prăjiți', 'Cartofi prăjiți'],
    [15, 'telefn', 'Telefonul'],
    [15, 'portofleul', 'Portofelul'],
    [15, 'incarcatorul', 'Încărcătorul'],
    [15, 'încărcătorlu', 'Încărcătorul'],
    [1, 'porsop', 'Prosop'],
    [2, 'cozoanc', 'Cozonac'],
    [2, 'sarmalle', 'Sarmale'],
    [7, 'fotbak', 'Fotbal'],
    [7, 'hanbal', 'Handbal'],
    [1, 'loveel', 'Bani'],

    // old spelling, no diacritics, capitals, punctuation
    [28, 'mîncare', 'Mâncare'],
    [108, 'pîine', 'Pâine'],
    [108, 'PAINE', 'Pâine'],
    [482, 'mama, ce scump!!!', 'Mamă, ce scump'],
    [2, 'salata de boeuf', 'Salată de boeuf'],
    [2, 'salată boeuf', 'Salată de boeuf'],

    // numbers
    [7, 'formula unu', 'Formula 1'],
    [7, 'f1', 'Formula 1'],
    [456, 'mai am cinci minute', 'Mai am 5 minute'],
    [208, 'vineri 13', 'Numărul 13'],

    // a shorter guess that fits one answer only
    [2, 'boeuf', 'Salată de boeuf'],
    [32, 'pastilă', 'Iau o pastilă'],
    [11, 'lumânare', 'Aprind o lumânare'],
    [11, 'lanterna', 'Aprind lanterna'],

    // a guess with a word or two more
    [129, 'mănâncă tot', 'Mănâncă!'],
    [129, 'hai, mănâncă', 'Mănâncă!'],
    [17, 'dorm toată ziua', 'Dorm'],

    // strong verbs: the past is another word
    [373, 'am deschis geamul', 'Deschid geamul'],
    [407, 'deschide geamul', 'Deschid geamul'],
    [407, 'închide ochii', 'Închid ochii'],
    [407, 'am închis ochii', 'Închid ochii'],
    [137, 's-a spart roata', 'Ți se sparge roata'],
    [208, 'oglindă spartă', 'Oglinda spartă'],
    [11, 'am aprins o lumânare', 'Aprind o lumânare'],
    [157, 'aprinde soba', 'Aprind soba'],
    [11, 'am aprins lanterna', 'Aprind lanterna'],
    [91, 'deschide bagajele', 'Deschid bagajele'],

    // more ways of saying the same thing
    [45, 'trag o țigară', 'Fumez'],
    [45, 'mă duc la o țigară', 'Fumez'],
    [439, 'trage o țigară pe scară', 'Fumează pe casa scării'],
    [93, 'pun bani deoparte', 'Economiile'],
    [93, 'strâng bani', 'Economiile'],
    [435, 'vorbesc pe la spate', 'Vorbesc cu colegii'],
    [497, 'nu-mi amintesc', 'Nu mai țin minte'],
    [497, 'nu-mi aduc aminte', 'Nu mai țin minte'],
    [497, 'am uitat', 'Nu mai țin minte'],
    [433, 'alimentez', 'Fac plinul'],
    [433, 'pun benzină', 'Fac plinul'],
    [29, 'aspir', 'Fac curățenie'],
    [91, 'dau drumul la televizor', 'Pornesc televizorul'],
    [157, 'dau drumul la căldură', 'Pornesc căldura'],
    [61, 'mă dau cu sania', 'Merg cu sania'],
    [194, 'dau o mână de ajutor la mutat', 'Ajută la mutat'],
    [463, 'se laudă', 'Se dă mare'],
    [252, 'se iau la ceartă', 'Se ceartă'],
    [252, 'fac scandal', 'Se ceartă'],
    [138, 'trimite mesaje', 'Se uită pe telefon'],
    [491, 'îl sărută', 'Îl pupă'],
    [132, 'te pup', 'Hai să-ți dau un pupic'],
    [52, 'mă oftic', 'Mă enervez'],
    [52, 'mă înfurii', 'Mă enervez'],
    [52, 'îmi sare muștarul', 'Mă enervez'],
    [136, 'urlă', 'Strigă'],
    [136, 'zbiară', 'Strigă'],
    [100, 'leafa', 'Salariul'],
    [100, 'leafa mică', 'Salariul'],
    [69, 'țoale', 'Haine'],
    [216, 'miliția', 'Polițistul'],
    [216, 'gabor', 'Polițistul'],

    // a light verb typed as it is takes extra words
    [418, 'mă uit la accident', 'Mă uit'],
    [418, 'mă uit curios', 'Mă uit'],
    [486, 'ce faci', 'Ce faci?'],

    // articles and plurals of slang words
    [267, 'puștiul', 'Copiii'],
    [267, 'puștii', 'Copiii'],
    [267, 'plozii', 'Copiii'],
    [1, 'lovelele', 'Bani'],
    [216, 'gaborul', 'Polițistul'],
    [216, 'sticleții', 'Polițistul'],
    [69, 'țoalele', 'Haine'],

    // verb forms
    [52, 'se enervează', 'Mă enervez'],
    [472, 'se laudă', 'Se lăudă'],
    [17, 'mă joc pe calculator', 'Mă joc'],

    // "baie" for the toilet, only where you go to it
    [330, 'să meargă la baie', 'Să meargă la toaletă'],
    [330, 'să se spele', 'Să se spele'],
    [91, 'merg la toaletă', 'Merg la baie'],
    [492, 'vreau la toaletă', 'Mă duc la baie'],
    [492, 'mă duc la baie', 'Mă duc la baie'],
    [284, 'pauză de baie', 'Pauză pentru toaletă'],
    [284, 'nu poate merge la baie', 'Pauză pentru toaletă'],
    [170, 'fac baie', 'Fac baie'],
    [32, 'fac baie', 'Fac un duș'],

    // wrong: other words that look alike
    [108, 'câine', null],
    [472, 'cană', null],
    [407, 'mă doare', null],
    [33, 'copiez', null],
    [224, 'gata', null],
    [23, 'carne', null],
    [52, 'serviciul', null],
    [12, 'pere', null],
    [12, 'vară', null],
    [173, 'gem', null],
    [378, 'pian', null],
    [384, 'pietonii', null],
    [486, 'face gălăgie', null],
    [138, 'stai jos', null],
    [497, 'mă uit la meci', null],
    [366, 'da', null],
    [514, 'vreau acasă', null],
    [23, 'carne', null],
    [23, 'dovleac', null],

    // wrong: "nu" turns the meaning around
    [17, 'nu dorm', null],
    [3, 'nu beau cafea', null],
    [129, 'nu mânca', null],

    // wrong: unrelated
    [1, 'umbrelă de ploaie', 'Umbrelă'],
    [3, 'mă uit la meci', null],
    [65, 'ciorbă de burtă', null],
    [15, 'mașina', null],

    // ambiguous: the host is asked for more
    [64, 'aparatele', null],
];

describe('guesses players type', () => {
    const byId = new Map(questions.map((question) => [question.id, question]));

    it.each(CASES)('#%i "%s" finds %s', (id, guess, expected) => {
        const question = byId.get(id);

        expect(question, `question #${id}`).toBeDefined();

        const list = answersOf(question as Question);
        const result = matchGuess(guess, list, none);
        const found =
            result.type === 'correct'
                ? list[result.index].text
                : result.type === 'ambiguous'
                  ? '?'
                  : null;

        expect(found).toBe(expected);
    });
});
