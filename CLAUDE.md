# Ce spun românii? — joc în browser (stil Family Feud)

Joc de petrecere în browser, după formatul emisiunii „Ce spun românii?". Se joacă pe un singur ecran (laptop/TV), două echipe, un prezentator care ține mouse-ul. Meniul și interfața sunt în **engleză**, **întrebările și răspunsurile sunt în română**.

Dezvoltatorul este foarte familiar cu Laravel. Preferă soluții simple, fără funcționalități pe care nu le-a cerut.

## Decizii luate (nu le redeschide fără motiv)

- **Backend:** Laravel (versiunea stabilă curentă).
- **Frontend:** Inertia + Vue 3 (starter kit oficial). Dacă dezvoltatorul preferă React, Inertia îl suportă la fel.
- **Stil:** Tailwind CSS.
- **Animații:** GSAP (întoarcerea căsuțelor, X mare, numărarea punctelor) și `<Transition>` din Vue pentru modale.
- **Sunete:** Howler.js (ding la răspuns corect, buzzer la X, sunet de răspuns repetat la runda rapidă, buton de mute).
- **Confetti** la ecranul de câștigător: `canvas-confetti`.
- **Bază de date:** SQLite (MySQL doar dacă aplicația ajunge online).
- **Fără panou de admin** (nu Filament, nu altceva) și **fără login / autentificare**.
- **Două ecrane, fără login și fără WebSockets.** Laptopul prezentatorului e conectat la un videoproiector (ecran extins); ambele ferestre rulează în același browser:
    - **Prezentator:** `/game/{uuid}/host/{key}` (pagina `Game` sau `FastMoney`), cu toate comenzile. `key` e `games.host_key`, generat la crearea jocului. Deschiderea linkului pune `hosting.{uuid}` în sesiune, iar toate rutele care schimbă jocul au middleware-ul `host` (`EnsureGameHost`, 403 fără sesiune). După Start game, redirect aici.
    - **Jucători (proiector):** `/game/{uuid}` (pagina `Display`), deschis din butonul **Player screen**. Nu are nicio acțiune: nici butoane, nici „?". Primește de la fereastra prezentatorului, prin `BroadcastChannel` (`resources/js/lib/display.ts`), o „fotografie" a ce au voie jucătorii să vadă. Răspunsurile neghicite nu sunt trimise niciodată. La deschidere sau refresh cere starea; fără fereastra prezentatorului deschisă arată un mesaj de așteptare.
    - Sunetele se aud din fereastra prezentatorului (aceeași ieșire audio); X-ul mare, modalele și confetti apar și pe proiector.
- Un refresh reia jocul activ: starea se reface din `round_events`, iar proiectorul primește din nou starea. Pe rutele care creează jocuri: `throttle`.
- **Starea rundei stă în browser** (reacție instantanee), și se salvează în baza de date la fiecare acțiune importantă (răspuns, X, final de rundă, final de joc).
- **Verificarea răspunsurilor se face în JavaScript**, pe răspunsurile rundei curente: fără diacritice, litere mici, sinonime, toleranță mică la greșeli de tastare. Serverul doar înregistrează rezultatul.
- **Potrivirea răspunsurilor** (`resources/js/lib/matching.ts`, listele de cuvinte în `resources/js/lib/lexicon.ts`):
    - fără majuscule, diacritice și punctuație; ortografia veche cu „î" („mîncare"); formele scurte se desfac („n-am bani" = „nu am bani");
    - cuvintele de legătură nu contează („salată cu conopidă" = „Salată de conopidă"), nici cele de umplutură: ce, mai, foarte, păi, cred că, auxiliarele (e, sunt, am, ai…) și pronumele (mă, te, se, îmi…): „e scump" = „Ce scump", „mă culc" = „Se culcă"; mai puțin când răspunsul e format doar din ele;
    - „nu" contează mereu („nu mănâncă" ≠ „Mănâncă!");
    - terminațiile: articolele, pluralul și formele verbului se scot din cuvânt, cu alternanțele ea/e și oa/o („geamul" = „Geamurile", „ferestrele" = „Fereastră", „citește" = „Citesc", „pleacă" = „Plec", „ne certăm" = „Se ceartă"); la rădăcini scurte terminația contează („măr" ≠ „mare", „gât" ≠ „gata", „bărbați" ≠ „barbă");
    - lexiconul citește un cuvânt ca altul (`SAME_WORDS`): regionalisme („barabule" = „cartofi", „pită", „curechi"), argou („lovele" = „bani", „gabor", „criță", „țoale"), forme de chat („nush", „pt", „tb"), pluraluri și verbe neregulate („copii", „oile", „deschis" = „deschide", „iau" = „ia"), numere („cinci" = „5"); și cuvintele englezești uzuale (`ENGLISH_WORDS`: „pui crispy" = „Pui crocant");
    - expresii cu același sens (`SAME_PHRASES`, `READ_TOGETHER`): „dau un telefon" = „sun", „fac de mâncare" = „gătesc", „trag o țigară" = „fumez", „mă duc" = „merg" (dar nu „îl duc"); „merg/vreau la baie", „pauză de baie" = „toaletă" (dar „Fac baie" rămâne baie);
    - greșeli de tastare: prima literă trebuie să fie aceeași; la cuvinte sub 6 litere doar două litere inversate („porsop" = „Prosop", dar „doare" ≠ „doarme"), 6–8 litere o greșeală, de la 9 litere două;
    - ordinea cuvintelor nu contează.

    Un răspuns mai scurt („conopidă") e acceptat doar dacă se potrivește cu **un singur** răspuns; dacă se potrivește cu mai multe („salată"), apare „Be more specific", fără X. Se acceptă și răspunsul întreg cu încă un cuvânt (două dacă răspunsul are mai multe cuvinte): „ia și mănâncă" = „Mănâncă!", „nu am bani" = sinonimul „nu am"; și un răspuns de minimum 2 cuvinte comune cu cel puțin 2/3 din cuvinte potrivite („când mai vii" = „Când vii iar?"). Verbele prea generale (fac, dau, iau, stau, pun, vreau, pot, merg, mă uit) nu sunt acceptate singure ca parte dintr-un răspuns („îl iau" ≠ „Iau în greutate"), iar un răspuns format doar din ele primește cuvinte în plus numai dacă verbul e scris la fel („mă uit la accident" = „Mă uit", dar „fac gălăgie" ≠ „Ce faci?"). La mai multe potriviri câștigă cea mai apropiată: identic, apoi mai scurt, apoi cu cuvinte în plus, apoi parțial; o potrivire doar prin lexicon e puțin mai departe decât una scrisă la fel. Un răspuns care e **deja pe tabel** primește X (neatenție, ca în emisiune). Aceleași liste de cuvinte de legătură și de umplutură sunt folosite la validarea din `questions:import`.
    `matching.bank.test.ts` verifică banca reală: fiecare răspuns e găsit după textul și sinonimele lui (și fără diacritice, și cu majuscule), plus peste 200 de răspunsuri tastate ca de jucători. Rulează-l după orice schimbare în `intrebari.json` sau în lexicon.

- **Furtul:** după al treilea X, cealaltă echipă are **un singur răspuns**; dacă e pe tabel, ia toate punctele rundei (inclusiv cele ghicite de prima echipă). La al doilea X apare 3 secunde un modal care anunță cealaltă echipă că se poate sfătui.
- **Multiplicatori ficși:** rundele 1–3 normale, runda 4 ×2, runda 5 ×3 (`Game::MULTIPLIERS`).
- **Undo** pentru ultimul X sau răspuns (șterge ultimul `round_event`).
- **Show answers** (doar pe pagina prezentatorului): arată toate răspunsurile întrebării, estompate, înainte să fie ghicite. Proiectorul nu le vede. Se poate apăsa doar după Reveal question și se oprește singur la runda următoare și la „Replace question".

## Design: stilul A, „Studio TV"

Machete (canvas, ecrane Home, Prepare game, Game board): https://claude.ai/artifact/MmKKYhhid77sny3uq1ww47 (artboard-urile cu prefixul `A`).

Fonturi: **Baloo 2** (titluri, cifre, butoane mari; 600/800) și **Inter** (restul; 400/500/600/700).

| Rol                                                  | Culoare                                               |
| ---------------------------------------------------- | ----------------------------------------------------- |
| Fundal pagină                                        | `#0B1530`                                             |
| Fundal radial Home                                   | `#1C2C5E` → `#0B1530`                                 |
| Panou / card                                         | `#13224A`, chenar `#22356B`                           |
| Panou echipă activă                                  | `#1A2B5C`, chenar și glow `#F5B82E`                   |
| Input fundal                                         | `#0B1530` / `#0F1B3D`                                 |
| Auriu (accent principal, butoane, răspuns dezvăluit) | `#F5B82E` (hover `#FFD36B`, umbră buton `#B9851A`)    |
| Albastru (căsuță de răspuns nedezvăluită)            | `#1E3370`, chenar `#2F4A94`                           |
| Albastru input capitan / buton Check                 | `#5B7BD8`                                             |
| Text principal                                       | `#E8ECF8` / alb                                       |
| Text secundar                                        | `#B9C3E3`, `#9AA7D1`                                  |
| Roșu X                                               | `#E5484D` (accent text pericol `#FF8A7A` / `#FF9A8B`) |

Forme: titlul în „pastilă" cu chenar auriu, butoane rotunjite complet (pill) pentru acțiunile mari, colțuri 12–24px la carduri și inputuri. Căsuță de răspuns dezvăluită: fundal auriu, text majuscule, punctajul într-un pătrat închis în dreapta. Butonul „?" (reguli) apare **în colțul dreapta jos al fiecărei pagini** (mai puțin ecranul jucătorilor) și deschide un modal cu regulile. Lasă loc în layout ca să nu acopere alte butoane.

Accesibilitate: butoane reale (`<button>`, `<a>`), `aria-label` pe butoanele cu icoane, contrast minim 4.5:1 pentru text, țintă de atingere ≥ 44px, respectă `prefers-reduced-motion`.

## Fluxul aplicației

### 1. Home

Titlu „Ce spun românii?" mare și rotunjit, buton **Play** → Prepare game.

### 2. Prepare game

Același titlu, mai mic. Două moduri: **Default teams** și **Randomize teams**.

**Default teams:** două coloane (a doua în oglindă). Fiecare echipă are:

- Team name (max 30 caractere) + buton „randomize name";
- Captain (max 15 caractere), evidențiat;
- membri (max 15 caractere fiecare), nu sunt evidențiați;
- buton „Add member" (max 8 membri/echipă, deci 8 jucători incluzând căpitanul).
  O echipă are **minimum 2 jucători** (căpitan + 1). Fiecare membru are buton de ștergere, **mai puțin căpitanul**, și butonul de ștergere dispare și de lângă ultimul membru dacă echipa ar rămâne sub 2 jucători.

**Randomize teams:** minimum 4 inputuri pentru nume jucători, maximum 16 în total. Se poate șterge un input doar dacă rămân cel puțin 4. Când toate sunt completate, butonul **Randomize** împarte jucătorii aleatoriu în două echipe și arată pagina Default în care numele jucătorilor și căpitanii **nu mai pot fi editați**. Rămâne editabil doar numele echipei.

Buton **Start game**.

### 3. Înainte de fiecare rundă

Modal de 10 secunde (cu buton Skip): numărul rundei, jucătorul din echipa 1 vs jucătorul din echipa 2, și tipul rundei (normală / puncte ×2 / ×3).

### 4. Runda

- Mai întâi se vede doar un buton mare **Reveal question**, care apoi este înlocuit de întrebare. Pe proiector întrebarea apare abia după duel, când o echipă a ales Play sau Pass; până atunci se vede „Face-off!" și cine iese în față. **Replace question** e disponibil pe tot parcursul rundei: cere confirmare, apoi runda (nu jocul) pornește de la început cu altă întrebare; răspunsurile, punctele și X-urile rundei se șterg, scorurile echipelor rămân.
- Pagina: întrebarea sus într-un box, sub ea punctajul rundei, la mijloc tabelul de răspunsuri (2 coloane, 5 rânduri, 10 locuri, rândurile nefolosite rămân goale), dedesubt un input pentru răspunsul ghicit. În stânga echipa 1 (nume, scor total, X-uri acumulate), în dreapta echipa 2.
- **Duelul (face-off)**, după Reveal question: un modal care se închide doar alegând cine a apăsat primul pe buzzer. Acela răspunde primul; dacă nimerește locul 1, câștigă direct. Altfel răspunde și adversarul, iar câștigă răspunsul mai sus în clasament. Dacă greșesc amândoi, răspund următorii doi jucători, fără un nou buzz: începe tot echipa care a apăsat prima pe buzzer. Câștigătorul alege **Play** sau **Pass**. Greșelile din duel arată X-ul, dar nu se numără la cele 3; punctele răspunsurilor găsite în duel intră în punctajul rundei. Logica stă în `resources/js/lib/round.ts`.
- **Cine răspunde:** duelul din runda N începe cu jucătorul N din fiecare echipă (runda 1: căpitanii); la o dublă ratare vin următorii, niciodată înapoi la căpitan; la capătul listei se reia de la început. După duel, echipa care joacă își alege singură ordinea: nu se mai afișează cine răspunde (nici pe tabel, nici pe proiector). La furt decide echipa.
- Răspuns greșit al echipei care joacă: X mare pe tot ecranul și un X în plus la echipă.
- La **3 X-uri** într-o rundă apare un modal amuzant, în engleză, de forma „Ghinion, _{Team A}_! _{Team B}_, your chance to steal the points". Jocul trece la cealaltă echipă; dacă ghicește, **fură punctele**, altfel punctele rămân la prima echipă.
- **Reveal all answers** arată pe rând răspunsurile neghicite; apoi se poate trece la runda următoare.
- Un buton pentru fiecare echipă prin care se atribuie un X dacă a expirat timpul.
- **End round** (înlocuiește „Reveal all answers" când toate răspunsurile sunt pe tabel) atribuie punctele automat echipei câștigătoare a rundei (inclusiv multiplicatorul).
- **End game** disponibil pe tot parcursul jocului (cu confirmare).

### 5. Număr de runde

5 runde. Fiecare concurent trebuie să participe la câte o rundă. Dacă echipa are sub 5 jucători, jucătorii rămași pentru runde se aleg **prin rotație** (nu complet aleatoriu), ca nimeni să nu joace a doua oară înainte ca ceilalți să fi jucat o dată.

### 6. Final

La finalul ultimei runde apare un mesaj amuzant care desemnează echipa câștigătoare (+ confetti).

### 7. Runda rapidă

Pornește din ecranul de final („Play fast money", doar dacă o echipă a câștigat): prezentatorul alege 2 jucători din echipa câștigătoare; serverul alege 5 întrebări noi (`Question::available()`, fără cele din rundele jocului) și creează 10 rânduri în `fast_money_entries` (`answer` null = încă nerăspuns, șir gol = pass). Logica stă în `resources/js/lib/fastMoney.ts`, pagina în `FastMoney.vue`.

Tabel: întrebare | răspuns jucător 1 | punctaj | răspuns jucător 2 | punctaj.

- **Reveal questions** arată toate întrebările desemnate.
- **All answers** (doar la prezentator) deschide un modal cu cele 5 întrebări, toate răspunsurile lor și punctajele.
- **Start timer**: 20 de secunde pentru primul jucător, 25 pentru al doilea (ultimele 5 secunde fac tic, la final buzzer).
- **Replace** lângă fiecare întrebare o schimbă pentru ambii jucători și le șterge răspunsurile la ea (cere confirmare doar dacă există răspunsuri).
- Se răspunde pe rând, întrebările în ordine; **Pass** sare peste o întrebare; × șterge un răspuns ca să fie reintrodus.
- Buton care **ascunde răspunsurile primului jucător** (și punctele lui: în locul totalului se vede doar punctajul celui de-al doilea), ca al doilea să nu le vadă.
- Dacă al doilea repetă un răspuns al primului (același răspuns de pe tabel sau aceleași cuvinte), sunet de răspuns repetat + animație, răspunsul nu se înregistrează.
- La final: totalul și „Finish the game"; ecranul de final arată și punctele din runda rapidă. Pragul de premiu (ex. 200) nu e implementat (neconfirmat).
- Pe proiector: cronometrul mare, totalul și tabelul cu răspunsurile date (textul de pe tabel când se potrivește) și punctele, fără textul întrebărilor (le citește prezentatorul). Butonul care ascunde răspunsurile primului jucător le ascunde și pe proiector.

### 8. Fără repetarea întrebărilor

Fiecare joc are în cele 5 runde **minimum 2 întrebări din emisiune** (`Game::SHOW_QUESTIONS`), **minimum 2 picante** (`Game::SPICY_QUESTIONS`) și una aleatorie din toate cele rămase, puse în ordine aleatorie; „Replace question" ia o întrebare cu același ton. Runda rapidă folosește **doar întrebări normale**, fără cele picante și fără cele din emisiune.

O întrebare apărută într-un joc nu mai apare câteva jocuri. Implementare: `questions.last_used_game` (număr sau id); la pornirea jocului se aleg întrebările cu `last_used_game` cel mai vechi (sau NULL), amestecate. Când toate au fost folosite, ciclul se resetează. „Replace question" ia pur și simplu următoarea întrebare disponibilă. `php artisan questions:reset` golește `last_used_game`, deci toate întrebările redevin disponibile (nu în timpul unui joc). O întrebare înlocuită rămâne marcată ca folosită, la fel ca una jucată, și în runde, și la runda rapidă.

## Propuneri discutate, încă neconfirmate de dezvoltator

Nu le implementa fără să întrebi:

- Click manual pe o căsuță ca să fie dezvăluită (pentru răspunsurile corecte pe care potrivirea automată nu le prinde).
- Prag de puncte pentru marele premiu la runda rapidă (ex. 200).
- Comutator „Family mode" care ascunde întrebările marcate `picant`.
- Ecranul jucătorilor pe alt dispozitiv decât laptopul prezentatorului (ar cere polling sau Laravel Reverb).

## Baza de date

| Tabel                | Câmpuri principale                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| `questions`          | id, text, sursa, ton (`normal`/`picant`/`emisiune`), activ, last_used_game                           |
| `answers`            | id, question_id, text, puncte, ordine, `synonyms` (JSON)                                             |
| `games`              | uuid, host_key, status (`setup`/`playing`/`fast_money`/`finished`), runda curentă                    |
| `teams`              | game_id, nume, scor, is_playing                                                                      |
| `players`            | team_id, nume, is_captain, runde jucate                                                              |
| `rounds`             | game_id, număr, question_id, multiplicator, echipa care joacă, is_steal, echipa câștigătoare, puncte |
| `round_events`       | round_id, tip (`buzz`/`answer`/`strike`/`control`/`reveal`), answer_id, team_id                      |
| `fast_money_entries` | game_id, player_id, question_id, răspuns, puncte                                                     |

Sinonimele sunt o coloană JSON în `answers`, nu un tabel separat.

## Banca de întrebări: `intrebari.json`

Fișierul este sursa unică de adevăr, ținut în git. Se importă cu o comandă Artisan:

```
php artisan questions:import
```

Comanda face `updateOrCreate` după `id`, deci poate rula de oricâte ori fără duplicate. La import validează: suma punctelor ≤ 100, 3–8 răspunsuri pe întrebare, fără sinonime care apar la două răspunsuri din aceeași întrebare, și afișează exact ce e greșit.

Format (646 de întrebări, în jur de 7.600 de sinonime):

```json
{
    "id": 1,
    "intrebare": "Ce iei cu tine la mare?",
    "sursa": "estimare",
    "ton": "picant",
    "raspunsuri": [
        { "text": "Prosop", "puncte": 31, "sinonime": ["cearșaf de plajă"] }
    ]
}
```

- `sursa`: `estimare` (punctaje estimate), `protoqa` (traducere din ProtoQA, punctaje americane), `protoqa-adaptat` (traducere cu răspunsuri adaptate României). Pentru ProtoQA trebuie păstrată atribuirea autorilor (Boratko et al., 2020, licență CC BY 4.0): pune-o într-un subsol sau în README.
- `ton`: `"picant"` (umor picant) sau `"emisiune"` (întrebări luate din emisiune, id 547–646, chiar dacă sunt și picante). Lipsa lui înseamnă normal.
- **Punctajele nu sunt date reale** (cele românești sunt estimări). Ideal ar fi ca, în timp, să fie înlocuite cu rezultate de sondaj; poate un mod „sondaj" în joc.

## Scurtături de test

Doar cu `APP_ENV=local` (prop-ul partajat `devTools`, `DevController::enabled()`), butoane cu chenar punctat; în alt mediu sunt ascunse, iar ruta răspunde 404:

- **Fill teams** (Prepare game): nume de echipe și jucători de probă (`resources/js/lib/dev.ts`); la Randomize teams îi și împarte.
- **Skip round** (prezentator): o echipă aleasă aleatoriu ia toate punctele rundei (prin ruta obișnuită `end`).
- **Skip to fast money** (prezentator, `POST /game/{uuid}/dev/fast-money`): rundele rămase merg la echipa din frunte (10 × multiplicator), apoi pornește runda rapidă cu primii doi jucători ai ei (`Game::startFastMoney`, folosit și de `FastMoneyController`).

## Convenții

- Banca de întrebări stă în `database/data/intrebari.json`; atribuirea ProtoQA e în `README.md`.
- Teste Pest pentru server (import, crearea jocului, salvarea rundelor, runda rapidă) în `tests/Feature`; teste Vitest pentru logica jocului din `resources/js/lib` (`round`, `teams`, `fastMoney`, `matching`, `dev`, plus `matching.bank.test.ts` pe banca reală). Rulează `composer test` și `npx vp test run`.
- Păstrează logica jocului (X-uri, furt, rotația jucătorilor) separat de componentele Vue, într-un modul sau un composable testabil.
- Nu adăuga autentificare, panouri de admin sau pachete mari fără acordul dezvoltatorului.
