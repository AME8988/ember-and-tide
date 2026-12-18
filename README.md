# ember-and-tide

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/AME8988/ember-and-tide/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/AME8988/ember-and-tide/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Ember & Tide** — a lantern-lit card duel against the Tidekeeper. Play creatures and spells from a 35-card deck across four elements (Ember, Tide, Thorn, Star — told apart by colour and shape), guard your hero, read the Tidekeeper's intent banner, and burn the tide from 30 HP to 0. Element triangle Ember › Thorn › Tide › Ember grants +1 attack; Guard, Swift, Drain, Freeze and battlecries make every hand a decision.

## Run it

```sh
# play in a desktop browser (any static server works, fully offline)
python3 -m http.server --directory game 8080
# then open http://localhost:8080

# hand the entry in (copies game/ + screenshots/ and writes dossier.json)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

# rule tests
node --test
```

Controls: mouse or keys 1–7 to play cards, click a glowing creature then a target to attack, Enter ends the turn, H help, M mute.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
