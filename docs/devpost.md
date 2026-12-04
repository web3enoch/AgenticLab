# Devpost Submission Materials

## Project description

AgenticLab is a virtual lab for science and engineering that runs on any phone with
no software to install. A student describes an experiment in plain language; an AI
agent powered by OpenRouter writes a script, runs the experiment in MatLite
(a browser-based MATLAB-style engine), and returns a labelled chart and a downloadable
PDF lab report. The first demo is a low-speed wind-tunnel lift-coefficient sweep.
Built for students in Nigeria and anywhere else with limited access to campus labs
and engineering software.

## Kiro use write-up

Kiro was used throughout this build:

- **Spec generation (Auto mode)**: the `.kiro/specs/agenticlab/` files were drafted
  through the planning conversation, covering requirements, design, and implementation
  tasks before a line of code was written. This kept the scope tight on a 50-credit,
  3-day budget.

- **Task execution**: each of the 9 tasks was executed with Kiro, keeping implementation
  scoped and incremental. The mock-first ordering (Tasks 2–5 before live API) meant
  the core flow was verified with zero API spend before the first live call.

- **Context gathering**: Kiro read the existing MatLite source (`worker.ts`,
  `protocol.ts`) to inform the worker-client design without manual review.

What changed: the spec-first approach prevented scope creep. The structured task
breakdown made it possible to build, test, and verify each piece independently on
a tight credit budget.

## Disclosure

MatLite is a pre-existing compute engine. AgenticLab's interface, agent loop,
MatLite adapter, and report flow were built during Kiroween 2026.

## Submission category

Enter Frankenstein. Select the Best Student Project bonus for Frankenstein
if claiming student eligibility. [Official rules](https://kiroween.devpost.com/rules)

This project combines:
- A conversational agent (OpenRouter LLM with tool calling)
- A deterministic compute engine (MatLite, browser Web Worker)
- A phone-friendly interface (Vite + React, 360 px mobile-first)

This is the "Frankenstein" combination of AI + existing tools the bonus targets.

**Student details to add on Devpost:**
- Name: Enoch
- University: Lagos State University (LASU)
- Enrollment status: current student
- Add your LinkedIn profile, student email, year of study, and degree in Devpost.

## Demo video

**Functional app:** https://agenticlab-chi.vercel.app

**Public repository:** https://github.com/web3enoch/AgenticLab

**Video link:** [AgenticLab Kiroween demo on YouTube](https://youtu.be/YoACfD7yLhU?si=25gsI7TxnNnmq3Yf)

> Record and upload a public YouTube video under three minutes showing the app running on a phone:
> 1. The canonical acceptance prompt: "Use the virtual wind tunnel to plot lift
>    coefficient from −6° to 6° in 2° steps. Explain what happens at 0°."
> 2. The chart appearing with axis labels
> 3. The four-section lab report
> 4. The PDF download
> 5. A brief description of the architecture (agent → worker → report)
