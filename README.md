# Spec reviewer skill

> **Status:** written by an AI coding agent from an agreed design and not yet reviewed by a person. See [AI-DECLARATION.md](AI-DECLARATION.md).

An agent skill that reviews one component against its spec, independently of whoever wrote it. It has two modes:

- **Spec mode** checks a drafted contract against the parts of the plans it has to serve, before anyone approves it.
- **Code mode** checks a built component against its approved contract, a service's SQL and migrations included. A UI is run in a real browser and looked at with a UX designer's eye as well. A workflow (a program that runs on a schedule) is run against stand-ins that fail, repeat it or cut it off, to see that nothing is done twice, leaks or is left running.

It reports what it finds and fixes nothing. Its findings go to a YAML file in the reviewed package, which a review page can show and another agent can work from.

It's used with [solution-planner](https://github.com/clarabstract/solution-planner), [spec-component](https://github.com/clarabstract/spec-component) and [attention-rater](https://github.com/clarabstract/attention-rater). This is an experiment, and the format may change between versions.

- [SKILL.md](SKILL.md): what the reviewer does
- [docs/findings-format.md](docs/findings-format.md): the findings file, with an [example](docs/examples/findings.yaml)
- [references/](references/): what it checks in SQL, UIs, workflows and code markers, and [when it runs a program at all](references/running.md)
- [scripts/](scripts/): a stand-in for a service, and a runner that shows what a program leaves running. They need Node 22 or later and nothing else

**It runs code nobody has read yet, on your computer and as you.** The reviewer reads the program first and gives it no real addresses or credentials, but nothing blocks the network or walls the program off. The runner has been tried on Windows only.
