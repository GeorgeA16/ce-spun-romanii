# Ce spun românii?

A browser party game in the style of the TV show "Ce spun românii?" (the Romanian Family Feud). It is played on a laptop connected to a TV or projector: two teams, and a host who holds the mouse and types the answers. The host has their own page with every control; the players watch a separate screen. The interface is in English; the questions and answers are in Romanian (646 questions).

Built with Laravel, Inertia, Vue 3, Tailwind CSS and SQLite. No account, login or internet connection is needed once it is installed.

## Requirements

- **PHP 8.4** or newer, with the `pdo_sqlite`, `sqlite3`, `mbstring`, `xml` and `curl` extensions
- **Composer** 2
- **Node.js 22** or newer (npm comes with it)
- **Git**

On Windows, the easiest way is to run the project in **WSL** (Ubuntu). On Ubuntu or Debian:

```bash
sudo apt install php8.4-cli php8.4-sqlite3 php8.4-mbstring php8.4-xml php8.4-curl unzip
```

Composer: https://getcomposer.org/download/. Node: https://nodejs.org (or through `nvm`).

## Installation

```bash
git clone <repository-url>
cd ce-spun-romanii
composer run setup
```

`composer run setup` does everything, once:

1. installs the PHP and JavaScript packages;
2. creates the `.env` file and the application key;
3. creates the SQLite database (`database/database.sqlite`);
4. imports the questions;
5. builds the frontend.

## Running it

```bash
composer run dev
```

Then open **http://localhost:8001** in a browser. Stop it with `Ctrl+C`.

The game uses two screens on the same laptop: the presenter's page on the laptop, and the players' screen on a TV or projector connected as an extended display.

1. Start a game: you land on the presenter's page.
2. Click **Player screen**: it opens in a new window. Drag that window to the TV or projector and put it in full screen (`F11`).
3. Play from the presenter's page. The players' screen has no buttons: it shows the board, the points, the X's and the result, and never an answer that was not guessed.

Both windows must stay open in the same browser on the same laptop. The presenter's address contains a secret key: only that window can change the game.

## How to play

1. **Play**, then **Prepare game**. Choose the teams:
    - **Default teams**: type the team names, the captains and the members (2–8 players per team);
    - **Randomize teams**: type 4–16 names, and the game splits them randomly into two teams.
2. **Start game**. The game has **5 rounds**: rounds 1–3 are normal, round 4 scores double and round 5 triple. Before each round, the game shows who comes forward from each team.
3. **Reveal question**: each game has at least two questions from the TV show and two spicy ones among its 5 rounds. The host reads the question out loud. The players' screen shows it only after the face-off, once a team plays the board.
4. **The face-off**: the two players in front hit the "buzzer" (in practice, whoever slaps the table first). The host picks on screen who was first. That player answers first; if the answer is not the top one, the opponent answers too. The answer higher on the board wins. The winner chooses **Play** (their team plays) or **Pass** (the board goes to the other team).
5. **The round**: the playing team answers in turn, one player after another. The host types what the players say and presses Enter:
    - if the answer is on the board, the tile flips and the points add up;
    - if it is not, the team gets an **X**;
    - if the answer fits several tiles, "Be more specific" appears, with no X;
    - an answer that is already revealed gets an X (not paying attention, as on the show);
    - the time-out button gives a team an X when they take too long.
6. **The steal**: at the third X, the other team confers and gives **a single answer**. If it is on the board, they steal all the points of the round. Otherwise, the points stay with the first team.
7. **Reveal all answers** shows what nobody guessed; then move on to the next round.
8. After round 5, the winning team is announced. From there you can play **Fast money**: two players from the winning team answer 5 questions (never spicy ones or ones from the show) against the clock (20 seconds for the first, 25 for the second). The second player may not repeat the first player's answers.
    - **All answers** (host only) lists the 5 questions with all their answers and points.
    - **Replace**, next to each question, swaps it for both players and clears their answers to it.
    - **Hide <name>'s answers** hides the first player's answers and points, on both screens, while the second player plays.

Useful buttons during the game:

- **Show answers** shows the host every answer of the question, greyed out. The players' screen never shows them. It works once the question is revealed, and turns off by itself when a new round starts or the question is replaced.
- **Undo** cancels the last answer or X, if the host made a mistake.
- **Replace question** swaps the question at any point of the round. It asks first, then the round starts again with the new question; the team scores stay.
- **End game** stops the game.
- **?** (bottom right corner) shows the rules on every page.

Answers do not have to be typed exactly. The game accepts:

- answers without diacritics, and small typos;
- another form of the word ("geamul" = "Geamurile");
- regional words and slang ("barabule" = "cartofi", "lovele" = "bani");
- phrases with the same meaning ("dau un telefon" = "sun").

Refreshing either window does not lose the game: each game has its own address (`/game/...`). The sound can be turned off with the mute button.

## The questions

All questions are in `database/data/intrebari.json`. After editing the file, run:

```bash
php artisan questions:import
```

The command checks the whole file before writing anything and says exactly what is wrong. It can run any number of times without creating duplicates. Questions removed from the file are deactivated, not deleted.

The game remembers which questions were used, including the replaced ones, and picks the others first. To make all of them available again (after testing, for example, but not during a game), run:

```bash
php artisan questions:reset
```

The scores are not real survey results: the Romanian ones are estimates. The 100 questions marked `emisiune` are based on episodes of the TV show, reworded, with estimated scores. Questions marked `protoqa` and `protoqa-adaptat` are translated, or adapted, from **ProtoQA** (Boratko et al., 2020), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Development

```bash
composer test        # Pint, PHPStan, Pest
npm run check        # frontend formatting and lint
npm run types:check  # TypeScript
npm run test         # frontend game logic (Vitest)
```

The game logic (strikes, steals, player rotation, answer matching) lives in `resources/js/lib`, separate from the Vue pages in `resources/js/pages`.

### Testing shortcuts

With `APP_ENV=local`, a few dashed buttons help you test quickly; they are hidden, and the route answers 404, in any other environment:

- **Fill teams** (Prepare game): sample team names and players. In Randomize teams mode it also splits them.
- **Skip round** (presenter): a random team wins every answer of the round.
- **Skip to fast money** (presenter): the rounds left go to the leading team, and fast money starts with that team's first two players.
