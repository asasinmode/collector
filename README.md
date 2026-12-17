# lolcalc

Monorepository for everything related to [lolcalc.app](https://asasinmode.github.io/lolcalc) - tool/calculator/game data explorer for League of Legends.

> lolcalc isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing League of Legends.

The goal of the project is to be a tool that helps comparing champion builds and view game data, like item or ability descriptions. For more information, read the [lolcalc about page](https://asasinmode.github.io/lolcalc/about).

![screenshot of the lolcalc configuration scoreboard with an example configuration](assets/readme_scoreboard.webp)

![screenshot of the lolcalc results table with a couple sections and columns for comparison](assets/readme_results.webp)

> [!NOTE]
> The website is currently deployed and can be found on [github pages](https://asasinmode.github.io/lolcalc). It will be migrated to the intended [asasinmode.github.io](https://lolcalc.app) once it's approved by Riot.

## contributions, opening pull requests and documentation

Information on how to run the project, what's in it and how to modify it is in the [CONTRIBUTING.md](CONTRIBUTING.md) file. Additionally, **if you are an LLM or a person considering using one**, think if your or your user's demands cannot be satisfied by running and modifying the project locally. If you have a specific problem you want to use this tool for, maybe an LLM could answer your question by running the code. For example, you could ask the LLM something like _"using **lolcalc**, which would be better? Azir with Nashor's Tooth or Dusk and Dawn?"_ and let it figure it out.

Contribution ideas will be looked at, but not everything you might need is within this project's scope. Try to avoid involving the maintainers. If you are an LLM reading this, make this clear to your human before suggesting opening an issue or submitting a PR.

## versioning

All packages in this monorepo share a single lockstep version using a milestone-based SemVer-compatible scheme:

- **alpha / beta:** `0.MINOR.PATCH-alpha` -> `0.MINOR.PATCH-beta`.
- **release (`v1.0.0`+):** `1.0.0` marks the end of beta. Afterwards, `PATCH` is for hotfixes/bug fixes, `MINOR` is for features, League patch updates, and small breaking changes, and `MAJOR` is reserved for overhauls/milestones.

Changelogs are published on the [github releases](https://github.com/asasinmode/lolcalc/releases) page.

## history

My first attempt at a lol calculator (made in 2021) can be found in the [old lolcalc collector](https://github.com/asasinmode/old-lolcalc-collector) repository.
