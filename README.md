# Ce spun românii?

Joc de petrecere în browser, în stilul emisiunii „Ce spun românii?” (Family Feud). Se joacă pe un singur ecran, laptop sau TV: două echipe, iar un prezentator ține mouse-ul și tastează răspunsurile. Interfața e în engleză, întrebările și răspunsurile sunt în română (546 de întrebări).

Făcut cu Laravel, Inertia, Vue 3, Tailwind CSS și SQLite. Nu are nevoie de cont, de login sau de internet după instalare.

## Ce îți trebuie

- **PHP 8.4** sau mai nou, cu extensiile `pdo_sqlite`, `sqlite3`, `mbstring`, `xml` și `curl`
- **Composer** 2
- **Node.js 22** sau mai nou (vine cu npm)
- **Git**

Pe Windows, cel mai simplu e să rulezi proiectul în **WSL** (Ubuntu). Pe Ubuntu sau Debian:

```bash
sudo apt install php8.4-cli php8.4-sqlite3 php8.4-mbstring php8.4-xml php8.4-curl unzip
```

Composer: https://getcomposer.org/download/. Node: https://nodejs.org (sau prin `nvm`).

## Instalare

```bash
git clone <adresa-repo-ului>
cd ce-spun-romanii
composer run setup
```

`composer run setup` face tot, o singură dată:

1. instalează pachetele PHP și JavaScript;
2. creează fișierul `.env` și cheia aplicației;
3. creează baza de date SQLite (`database/database.sqlite`);
4. importă întrebările;
5. construiește frontend-ul.

## Pornire

```bash
composer run dev
```

Apoi deschide **http://localhost:8001** în browser. Oprești cu `Ctrl+C`.

Pentru joc pe TV: pune browserul pe tot ecranul (`F11`).

## Cum se joacă

1. **Play**, apoi **Prepare game**. Alegi echipele:
    - **Default teams**: scrii numele echipelor, căpitanii și membrii (2–8 jucători pe echipă);
    - **Randomize teams**: scrii 4–16 nume, iar jocul le împarte aleatoriu în două echipe.
2. **Start game**. Jocul are **5 runde**: rundele 1–3 sunt normale, runda 4 are puncte duble, runda 5 puncte triple. Înaintea fiecărei runde apare cine iese în față din fiecare echipă.
3. **Reveal question**: prezentatorul citește întrebarea.
4. **Duelul**: cei doi jucători din față apasă „buzzerul” (în realitate, cine bate primul în masă). Prezentatorul alege pe ecran cine a fost primul. Răspunde întâi acela; dacă nu nimerește locul 1, răspunde și adversarul. Câștigă răspunsul mai sus pe tabel. Câștigătorul alege **Play** (joacă echipa lui) sau **Pass** (dă tabelul celeilalte echipe).
5. **Runda**: echipa care joacă răspunde pe rând, jucător după jucător. Prezentatorul tastează ce spun jucătorii și apasă Enter:
    - dacă răspunsul e pe tabel, căsuța se întoarce și punctele se adună;
    - dacă nu e, echipa primește un **X**;
    - dacă răspunsul se potrivește cu mai multe căsuțe, apare „Be more specific”, fără X;
    - un răspuns deja dezvăluit primește X (neatenție, ca în emisiune);
    - butonul de timp expirat dă un X echipei, dacă au stat prea mult pe gânduri.
6. **Furtul**: la al treilea X, cealaltă echipă se sfătuiește și dă **un singur răspuns**. Dacă e pe tabel, fură toate punctele rundei. Altfel, punctele rămân la prima echipă.
7. **Reveal all answers** arată ce n-a ghicit nimeni, apoi treci la runda următoare.
8. După runda 5 apare echipa câștigătoare. De acolo se poate juca **Fast money**: doi jucători din echipa câștigătoare răspund la 5 întrebări contra cronometru (20 de secunde primul, 25 al doilea). Al doilea nu are voie să repete răspunsurile primului.

Butoane utile în timpul jocului:

- **Undo** anulează ultimul răspuns sau X, dacă prezentatorul a greșit.
- **Replace question** schimbă o întrebare care a mai apărut recent.
- **End game** oprește jocul.
- **?** (colțul din dreapta jos) arată regulile pe orice pagină.

Răspunsurile nu trebuie scrise exact. Jocul acceptă:

- răspunsuri fără diacritice și greșeli mici de tastare;
- altă formă a cuvântului („geamul” = „Geamurile”);
- regionalisme și argou („barabule” = „cartofi”, „lovele” = „bani”);
- expresii cu același sens („dau un telefon” = „sun”).

Un refresh de pagină nu pierde jocul: fiecare joc are adresa lui (`/game/...`). Sunetul se poate opri din butonul de mute.

## Întrebările

Toate întrebările sunt în `database/data/intrebari.json`. După ce modifici fișierul, rulează:

```bash
php artisan questions:import
```

Comanda verifică tot fișierul înainte să scrie ceva și spune exact ce e greșit. Poate rula de oricâte ori, fără să creeze duplicate. Întrebările scoase din fișier sunt dezactivate, nu șterse.

Punctajele nu sunt rezultate reale de sondaj: cele românești sunt estimate. Cele marcate `protoqa` și `protoqa-adaptat` sunt traduse, respectiv adaptate, din **ProtoQA** (Boratko et al., 2020), licență [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Pentru dezvoltare

```bash
composer test        # Pint, PHPStan, Pest
npm run check        # formatare și lint pentru frontend
npm run types:check  # TypeScript
npm run test         # logica jocului din frontend (Vitest)
```

Logica jocului (X-uri, furt, rotația jucătorilor, potrivirea răspunsurilor) stă în `resources/js/lib`, separat de paginile Vue din `resources/js/pages`.
