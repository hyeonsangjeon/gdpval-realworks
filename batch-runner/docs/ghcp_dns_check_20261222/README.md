# Why host names do not resolve in the network-on Codex sandbox, 2026-12-22

exp044 and exp046 ran the GitHub Copilot agent host's network-enabled profile. IP addresses could be reached from
the sandbox, but no host name resolved. The working hypothesis was that `/etc/resolv.conf` is a symlink into `/run`,
which the sandbox does not mount. `batch-runner/ghcp_ahp_dns_check.py` looked at the machines themselves. No model,
no credential, $0.

## Result

- On 14 of 15 GitHub-hosted `ubuntu-24.04` machines, `/etc/resolv.conf` is a symlink to
  `../run/systemd/resolve/stub-resolv.conf`. Inside the sandbox `/run` does not exist, the link points at nothing,
  and every lookup of `github.com` fails (`getaddrinfo` EAI_AGAIN, `getent` exit 2, `curl` exit 6).
- On the other machine it is an ordinary file, and lookups work in the sandbox as shipped.
- The network is not the obstacle. On all 15 machines, from inside the network-on sandbox, the runner's own resolver
  at 127.0.0.53 answers a direct UDP query and 1.1.1.1:443 accepts a connection. Nothing listens on 127.0.0.1:53,
  the address glibc falls back to without a `resolv.conf`.
- The missing file is the cause. In the second run (ten machines, all with the link), the check created the file the
  link points to inside the sandbox, with one line, `nameserver 127.0.0.53`. Lookups worked. It deleted the file, and
  they failed again. The sandbox's rules stayed as shipped.
- Read access to that one file is enough. With `"/run/systemd/resolve/stub-resolv.conf" = "read"` added to the
  profile's filesystem entries, lookups work on all 14 machines with the link. So does read access to its folder.

## Machines

"Works" means that `getaddrinfo`, `getent` and `curl` all resolved the name; "fails" means that none did.

| Run | Machine | Cloud | `/etc/resolv.conf` | No sandbox | Network on, as shipped | File created, then deleted | Read access to the folder | Read access to the file |
|---|---|---|---|---|---|---|---|---|
| 50988438810 | 1 | azure | link | works | fails | not run | works | works |
| 50988438810 | 2 | azure | link | works | fails | not run | works | works |
| 50988438810 | 3 | aws | link | works | fails | not run | works | works |
| 50988438810 | 4 | azure | ordinary file | works | works | not run | works | works |
| 50988438810 | 5 | azure | link | works | fails | not run | works | works |
| 50991390100 | 1 | aws | link | works | fails | works, then fails | works | works |
| 50991390100 | 2 | azure | link | works | fails | works, then fails | works | works |
| 50991390100 | 3 | azure | link | works | fails | works, then fails | works | works |
| 50991390100 | 4 | azure | link | works | fails | works, then fails | works | works |
| 50991390100 | 5 | azure | link | works | fails | works, then fails | works | works |
| 50991390100 | 6 | azure | link | works | fails | works, then fails | works | works |
| 50991390100 | 7 | azure | link | works | fails | works, then fails | works | works |
| 50991390100 | 8 | azure | link | works | fails | works, then fails | works | works |
| 50991390100 | 9 | azure | link | works | fails | works, then fails | works | works |
| 50991390100 | 10 | aws | link | works | fails | works, then fails | works | works |

The default profile (network off) was run too. Lookups fail there on every machine, the one with an ordinary file
included, because the sandbox refuses every IP socket (EPERM). It says nothing about the cause.

## Limits

- One runner image (20261129.29.1, the one exp044 to exp046 ran on) and one Codex version (0.163.0).
- The check runs `codex sandbox` with the agent host's own settings, not an agent session.
- 14 of 15 is a count over these machines, not a rate for GitHub's fleet.
- The first run had no "file created" step; its script is the one at `bc992398`.

## Records and how to check

`records/<run>-<machine>.json` is what the script printed in that machine's job log
([50988438810](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50988438810), script at `bc992398`;
[50991390100](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50991390100), script at `3a719d96`).
Both runs were started by a push to the branch that added the workflow. `.github/workflows/ghcp-ahp-dns-check.yml`
now runs only by hand. The script's docstring holds the reading rule. The records keep `nameserver` lines, never a
`search` or `domain` line, and no lookup's answers.

`batch-runner/tests/test_ghcp_ahp_dns_check.py` rebuilds the table above from the records.
