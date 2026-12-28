# Spec reviewer skill

> **Status:** written by an AI coding agent from an agreed design and not yet reviewed by a person. See [AI-DECLARATION.md](AI-DECLARATION.md).

An agent skill that reviews one component against its spec, independently of whoever wrote it. It has two modes:

- **Spec mode** checks a drafted contract against the parts of the plans it has to serve, before anyone approves it.
- **Code mode** checks a built component against its approved contract, a service's SQL and migrations included. A UI is run in a real browser and looked at with a UX designer's eye as well.

It reports what it finds and fixes nothing. Its findings go to a YAML file in the reviewed package, which a review page can show and another agent can work from.

It's used with [solution-planner](https://github.com/clarabstract/solution-planner), [spec-component](https://github.com/clarabstract/spec-component) and [attention-rater](https://github.com/clarabstract/attention-rater). This is an experiment, and the format may change between versions.

- [SKILL.md](SKILL.md): what the reviewer does
- [docs/findings-format.md](docs/findings-format.md): the findings file, with an [example](docs/examples/findings.yaml)
- [references/](references/): what it checks in SQL, UIs and code markers
