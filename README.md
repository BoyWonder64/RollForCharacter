# RollForCharacter

RollForCharacter is a cross-platform character sheet and tabletop companion app. It helps players manage characters and gives both players and game masters quick access to dice and game-tracking tools.

## Features

- Create and manage characters across three rulesets (5th Edition 2014, 5th Edition 2024, and 3.5 Edition), or a fully Homebrew one, including classes, multiclassing, level up, spells, equipment, feats, and portraits.
- Track limited-use class abilities such as Action Surge and Second Wind, with short and long rest recharge.
- Add homebrew content: a custom race and class per character, plus a shared Homebrew Library of races, classes, subclasses, weapons, armor, magic items, feats, monsters, abilities, and spells. The **Homebrew** ruleset has no built-in content: its characters are built from that library and the custom builders, with house rules switched on during creation.
- Roll dice and use character-aware rolls, with dice sound effects; roll history can be managed in the app.
- Track combat and game details such as hit points, conditions, rests, currency, and death saves.
- Customize the app with themes, fonts, and icons.
- Store app data locally in SQLite. The app is fully usable offline with no account.

### Built, awaiting a device check

These are implemented and covered by tests but haven't been confirmed on a device yet. They move up into the list above once they are (see "Needs a device check" in [TODO.md](TODO.md)).

- Create your own limited-use abilities and trackers (with icons and attached rolls), and adjust or hide built-in ones per character.
- Starting equipment from the class's real kit packages, with swaps limited to what the class is proficient with, and gear, gold and armor carried onto the new character.
- DM mode's Encounter tab: roll for the whole party at once, build encounters from the SRD bestiary, roll anything on a monster's stat block, and run a combined initiative order with saved encounters, plus session notes.

### Built, awaiting a real deploy

Implemented but not yet run on a real web deploy. See [docs/WEB_DEPLOYMENT.md](docs/WEB_DEPLOYMENT.md).

- Self-hosted web deploy (ZimaOS + Cloudflare Tunnel, via the included `Dockerfile`, `Caddyfile`, and `docker-compose.yml`).

## Tech stack

- React Native and React
- Expo and Expo Router
- TypeScript
- Expo SQLite with Drizzle ORM
- AsyncStorage for local settings and preferences
- expo-audio for dice sound effects
- Jest with `jest-expo`
- ESLint

The app is configured for Android, iOS, and web. The web build can be self-hosted with the included `Dockerfile`, `Caddyfile`, and `docker-compose.yml` (see [docs/WEB_DEPLOYMENT.md](docs/WEB_DEPLOYMENT.md)).

## Getting started

Install dependencies:

```sh
npm install
```

Start the Expo development server:

```sh
npm start
```

You can also start a platform-specific target with:

```sh
npm run android
npm run ios
npm run web
```

Use the Expo development server to open the app on a compatible simulator, device, or browser.

## Checks

Run the test suite:

```sh
npm test
```

Run the linter:

```sh
npm run lint
```

## Documentation

- [TODO.md](TODO.md) — roadmap, with homebrew as the top priority
- [docs/DATA_LAYER.md](docs/DATA_LAYER.md) — database tables, repo functions, and how to change the schema
- [docs/WEB_DEPLOYMENT.md](docs/WEB_DEPLOYMENT.md) — self-hosted web deploy

## Project structure

- `src/app/` — Expo Router screens and navigation
- `src/components/` — reusable UI and modal components
- `src/features/` — character, dice, DM, settings, icon, and spell functionality
- `src/data/` — game data and ruleset catalogs
- `src/db/` — SQLite setup, schema, migrations, and seed data (`schema.ts` and `schemaSql.ts` must be changed together)
- `src/theme/` — themes, colors, and fonts
- `assets/` — app images, icons, fonts, and sound effects

## Rules content and licences

The game rules data in `src/data/` comes from three openly licensed documents. The same notices, plus the full Open Game License text, are shown in the app under Settings → Legal & Licenses ([src/app/legal.tsx](src/app/legal.tsx)). Text has been reformatted and, in places, adapted.

**System Reference Document 5.1** (`src/data/rulesets/5e/`, and the 2014 monsters and magic items)

> This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.

**System Reference Document 5.2.1** (`src/data/rulesets/5e-2024/`, the feats, and the 2024 monsters and magic items)

> This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

**System Reference Document 3.5** (`src/data/rulesets/3.5e/`)

The files in `src/data/rulesets/3.5e/` are Open Game Content, used under the Open Game License v1.0a. The full licence text is in [src/app/legal.tsx](src/app/legal.tsx) (`OGL_FULL_TEXT`); sourcing notes are in [src/data/rulesets/3.5e/LEGAL.md](src/data/rulesets/3.5e/LEGAL.md).

> Open Game License v 1.0a Copyright 2000, Wizards of the Coast, Inc.
>
> System Reference Document Copyright 2000-2003, Wizards of the Coast, Inc.; Authors Jonathan Tweet, Monte Cook, Skip Williams, Rich Baker, Andy Collins, David Noonan, Rich Redman, Bruce R. Cordell, John D. Rateliff, Thomas Reid, James Wyatt, based on original material by E. Gary Gygax and Dave Arneson.

This project is not affiliated with, endorsed by, or sponsored by Wizards of the Coast. Art, font and sound credits are in [docs/ASSET_LICENSES.md](docs/ASSET_LICENSES.md).
