# The readouts of exp061 and exp062: how the files here were made

gpt-6.2-astra solved 175 of GDPval's 220 tasks in two runs: exp061_a62_rest88 (88 tasks) and exp062_a62_rest87 (87
tasks). A stage readout gathers in one file what one run recorded: the score of each task, why a task has none, and what
its attempts used. The two here were made on 1 January 2027, before the one retry round was sent.
[Amendment 3](../../../../docs/astra62-preregistration-amendment-3.md) needs them to say which tasks were lost, and by
whom. By our rules nothing is concluded from one of these runs alone. The report comes with all 220.

Everything ran offline on macOS, in a checkout of main at `8ecb89e46982ebccdf8e7c682b85fc22e1e49406`, with Python 3.12.

The inputs, for each run:

- **Its grade**, in `data/grades/`.
- **The parts' own records**, in `../astra62_rest175_search_20261229/controls_records/`.
- **The `self_report.json` of the published answers**, downloaded with the owner's yes. It is not copied here, as in the
  records before this one.

| Run | Revision of the answers on Hugging Face | sha256 of its `self_report.json` |
|---|---|---|
| exp061 | `286d88c789d577c49940ae2aa27147c4de417cbf` | `69b66a5bffc97d0f6ba7a1c3a021bfd43e6a8f76bb65e06a7677dfa7e26ac959` |
| exp062 | `9c0807f73c5ca2e30d39e0008b0857f3ea251a57` | `9ed562c679b795663bf94443ff22acd9946ff4aa7b94f2a036255b5e84f627ca` |

The command, here for exp062:

```
python -I -B scripts/sol_stage_readout.py --measures \
  --stage exp062_a62_rest87 <its grade> <its self_report.json> \
  --controls-record exp062_a62_rest87 <record of part 1> ... \
  --controls-record exp062_a62_rest87 <record of part 6> \
  --json stage_readouts/exp062_a62_rest87.readout.json
```

exp061 has seven parts. Both ended with exit 0 and an empty stderr.
