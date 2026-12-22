import { describe, expect, it } from 'vite-plus/test';
import { matchGuess, normalize, words } from './matching';

const answers = [
    { text: 'Salată de conopidă', synonyms: [] },
    { text: 'Salată de vinete', synonyms: ['zacuscă'] },
    { text: 'Prosop', synonyms: ['cearșaf de plajă'] },
    { text: 'Cremă de soare', synonyms: ['protecție solară'] },
    { text: 'Mama', synonyms: [] },
    { text: 'Mamaie', synonyms: ['bunica'] },
    { text: 'Mănâncă!', synonyms: [] },
    { text: 'Când vii iar?', synonyms: [] },
];

const none = new Set<number>();

function match(guess: string, revealed: Set<number> = none) {
    return matchGuess(guess, answers, revealed);
}

describe('normalize', () => {
    it('ignores case, diacritics and punctuation', () => {
        expect(normalize('  Salată, de CONOPIDĂ!  ')).toBe(
            'salata de conopida',
        );
        expect(normalize('Ştiinţă Știință')).toBe('stiinta stiinta');
    });

    it('reads the old spelling with î inside a word', () => {
        expect(normalize('mîncare pîine')).toBe(normalize('mâncare pâine'));
    });

    it('opens short forms and joins hyphenated articles', () => {
        expect(normalize('n-am s-a l-am')).toBe('nu am se a il am');
        expect(normalize('boss-ul selfie-uri tv-ul')).toBe(
            'bossul selfieuri tvul',
        );
        expect(normalize('Wi-Fi-ul')).toBe('wifiul');
    });
});

describe('words', () => {
    it('leaves out linking and filler words', () => {
        expect(words('păi cred că e foarte scump')).toEqual(['scump']);
        expect(words('salată cu conopidă')).toEqual(['salata', 'conopida']);
    });

    it('keeps the words when nothing else is left', () => {
        expect(words('ce e')).toEqual(['ce', 'e']);
    });

    it('reads regional, slang and chat words as the usual one', () => {
        expect(words('barabule')).toEqual(['cartofi']);
        expect(words('lovelele')).toEqual(['bani']);
        expect(words('gaborul')).toEqual(['politist']);
        expect(words('nush')).toEqual(['nu', 'stiu']);
    });

    it('reads "mă duc" as "merg", but not "îl duc"', () => {
        expect(words('mă duc la piață')).toEqual(['merge', 'piata']);
        expect(words('îl duc la școală')).toEqual(['duce', 'scoala']);
    });

    it('does not take a verb form apart as if it had an article', () => {
        expect(words('sala')).toEqual(['sala']);
        expect(words('vremuri')).toEqual(['vremuri']);
        expect(words('ținută')).toEqual(['tinuta']);
    });
});

describe('matchGuess', () => {
    it.each([
        ['salata de conopida', 0],
        ['SALATĂ DE CONOPIDĂ', 0],
        ['salata cu conopida', 0],
        ['conopida salata', 0],
        ['salata conopda', 0],
        ['prosopul', 2],
        ['porsop', 2],
        ['cearsaf plaja', 2],
        ['zacusca', 1],
        ['protectie', 3],
        ['mama', 4],
        ['mamaie', 5],
    ])('accepts "%s"', (guess, index) => {
        expect(match(guess)).toEqual({ type: 'correct', index });
    });

    it('accepts one word when it fits a single answer', () => {
        expect(match('conopida')).toEqual({ type: 'correct', index: 0 });
        expect(match('crema')).toEqual({ type: 'correct', index: 3 });
    });

    it.each([
        ['ia si mananca', 6],
        ['mananca tot', 6],
        ['cand mai vii', 7],
        ['cand vii iar acasa', 7],
        ['mama mea', 4],
    ])('accepts "%s", close enough to the answer', (guess, index) => {
        expect(match(guess)).toEqual({ type: 'correct', index });
    });

    it.each([
        ['geamul', 'Geamurile'],
        ['geamurile', 'Geam'],
        ['ferestrele', 'Fereastră'],
        ['cartofii', 'Cartofi'],
        ['pui crispy', 'Pui crocant'],
        ['e scump', 'Mamă, ce scump'],
        ['e foarte scump', 'Ce scump'],
        ['ce e asta', 'Ce e asta?'],
        ['crispy chicken', 'Pui crocant'],
        ['un job nou', 'Serviciu nou'],
    ])('accepts "%s" for "%s"', (guess, text) => {
        expect(matchGuess(guess, [{ text, synonyms: [] }], new Set())).toEqual({
            type: 'correct',
            index: 0,
        });
    });

    it.each([
        // short forms and filler words
        ['n-am bani', 'Nu-mi permit', ['nu am']],
        ['nu am bani', 'Nu-mi permit', ['nu am']],
        ['nam bani', 'Nu-mi permit', ['nu am']],
        ['păi cred că dorm', 'Dorm', []],
        ['mă culc', 'Se culcă', []],
        ['dorm toată ziua', 'Dorm', []],
        // regional words, slang, chat words
        ['barabule', 'Cartofi', []],
        ['crumpene prăjite', 'Cartofi prăjiți', []],
        ['lovele', 'Bani', []],
        ['loveel', 'Bani', ['lovele']],
        ['tv-ul', 'Televizorul', []],
        ['bolidul', 'Mașina', []],
        ['puștiul', 'Copilul', []],
        ['plozii', 'Copiii', []],
        ['țoale', 'Haine', []],
        ['leafa', 'Salariul', []],
        // verb forms
        ['citește', 'Citesc', []],
        ['citit', 'Citesc', []],
        ['iau', 'Ia', []],
        ['facem', 'Fac', []],
        ['plecăm', 'Plec', []],
        ['pleacă', 'Plec', []],
        ['învăț', 'Învață', []],
        ['ne certăm', 'Se ceartă', []],
        ['mă enervez', 'Se enervează', []],
        ['mă oftic', 'Mă enervez', []],
        ['am deschis geamul', 'Deschid geamul', []],
        ['am aprins o lumânare', 'Aprind o lumânare', []],
        ['s-a spart roata', 'Ți se sparge roata', []],
        ['cad', 'Cade', []],
        ['tatăl', 'Tata', []],
        ['mamei', 'Mama', []],
        ['oile', 'Oaie', []],
        // one thing said another way
        ['dau un telefon', 'Sun', []],
        ['fac de mâncare', 'Gătesc', []],
        ['trag un pui de somn', 'Dorm', []],
        ['mă duc la biserică', 'Merg la biserică', []],
        ['trag o țigară', 'Fumez', []],
        ['pun bani deoparte', 'Economisesc', []],
        ['nu-mi aduc aminte', 'Nu mai țin minte', []],
        ['dau drumul la televizor', 'Pornesc televizorul', []],
        ['mă dau cu sania', 'Merg cu sania', []],
        ['vorbesc pe la spate', 'Bârfesc', []],
        // typos
        ['carotfi', 'Cartofi', []],
        ['telefonl', 'Telefonul', []],
        ['telefn', 'Telefonul', ['telefon']],
        ['portofleul', 'Portofelul', []],
        // a light verb typed as it is, with more words
        ['mă uit la accident', 'Mă uit', []],
    ])('accepts "%s" for "%s"', (guess, text, synonyms) => {
        expect(matchGuess(guess, [{ text, synonyms }], none)).toEqual({
            type: 'correct',
            index: 0,
        });
    });

    it.each([
        // words that look alike
        ['doare', 'Doarme'],
        ['cană', 'Cântă'],
        ['câine', 'Pâine'],
        ['pian', 'Pâine'],
        ['copiez', 'Copiii'],
        ['cârnați', 'Carne'],
        ['bărbați', 'Barbă'],
        ['gata', 'Gât'],
        ['măr', 'Mare'],
        ['vin', 'Vină'],
        ['gem', 'Geamurile'],
        ['pietonii', 'Prietenii'],
        ['postaș', 'Poștală'],
        ['sală', 'Salut'],
        ['dovlecei', 'Dovleac'],
        // "nu" turns the meaning around
        ['nu dorm', 'Dorm'],
        ['nu mănâncă', 'Mănâncă!'],
        // a light verb says too little alone
        ['îl iau', 'Iau în greutate'],
        ['fac gălăgie', 'Ce faci?'],
        ['stai jos', 'Stă'],
        ['mă uit la meci', 'A uitat'],
    ])('rejects "%s" for "%s"', (guess, text) => {
        expect(matchGuess(guess, [{ text, synonyms: [] }], none)).toEqual({
            type: 'wrong',
        });
    });

    it('prefers the closest answer when several fit', () => {
        expect(match('salata de conopida cu maioneza')).toEqual({
            type: 'correct',
            index: 0,
        });
        expect(match('mamaie si mama')).toEqual({ type: 'ambiguous' });
    });

    it('asks for more when one word fits several answers', () => {
        expect(match('salata')).toEqual({ type: 'ambiguous' });
        expect(match('salata', new Set([0]))).toEqual({ type: 'ambiguous' });
        expect(match('salata', new Set([0, 1]))).toEqual({
            type: 'already',
            index: 0,
        });
    });

    it('says when the answer is already on the board', () => {
        expect(match('prosop', new Set([2]))).toEqual({
            type: 'already',
            index: 2,
        });
    });

    it.each([
        'umbrela',
        'de',
        '',
        'sal',
        'salata de fructe',
        'crema de zi',
        'cand pleci',
        'nu mananca',
        'du te si mananca ceva bun',
    ])('rejects "%s"', (guess) => {
        expect(match(guess)).toEqual({ type: 'wrong' });
    });
});
