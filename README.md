# NOVA BLOOM

An original arcade shooter for the make.fun "Make the best arcade game" bounty.

Pilot the lantern-moth through waves of thorn-foes. Blast them, gather sun
motes, and chain kills into a combo multiplier (up to x5) — a missed bolt
resets it. Catch capsules for Triple Bloom (spread shot), Swift Petal (rapid
fire) and Aegis Leaf (shield). A Bramble Queen boss anchors every 5th wave.

## Play

- Move: WASD / arrow keys / mouse (hold to steer toward the pointer)
- Fire: hold SPACE / Z / click
- Pause: P — Mute: M — Restart after game over: SPACE / click

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

The game is plain static files under `game/` (no build step, no network):
`game/index.html` + ES modules under `game/src/`. Sound is synthesized live
with WebAudio — no audio files. Screenshots are real renders of the game,
staged with `?shot=title|play|boss|end&seed=1`.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library.

## License

MIT — see [LICENSE](LICENSE).
