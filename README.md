# ParkSmart: College Parking Finder

CSCI 4250 Human-Computer Interaction, Fall 2026, Nicholas Palmgren

ParkSmart is a mobile-friendly app that helps students find an open parking lot
near the campus building they're going to. It shows campus lots on a map, marked by
availability, and suggests the closest lots that still have open spots.
Availability is simulated.

**Start here:** open [`final-app/index.html`](final-app/) in a web browser.

## What was implemented at each milestone

### Milestone 1: proposal, lo-fi prototype and tutorial

- **Lo-fi paper prototype** (`docs/ParkSmart_LoFi_Prototype_M1.pdf` / `.pptx`): four
  screens (Campus Map, Find a Building, Best Lots, Lot Info) with mini-specs.
- **Tutorial code** (`tutorial-leaflet/`): the official Leaflet Quick Start and
  Leaflet on Mobile tutorials, to learn the map library.
- **First coded prototype** (`parksmart-app/`): the four M1 screens built with
  Leaflet. Lot markers colored by availability, a building search, the 3 closest lots
  with space, Lot Info with a Google Maps hand-off, and simulated availability by hour.

### Milestone 2: refined prototype

- **Runnable prototype** (`m2-prototype/`): a clickable set of refined sketches
  (open `index.html`). New in the design: a lot preview card on the map, recent
  buildings, an "all lots full" screen, fill bars, "Updated 2 min ago", and a Back to
  map button.
- **Paper prototype and writeup** (`docs/ParkSmart_M2_Writeup.*`): tested the flow
  on paper; added a shape legend so the map works without color, and the Gym.

### Final implementation

- **Working app** (`final-app/`): everything from Milestone 2 built for real on top of
  the Leaflet prototype, plus the permit filter that M1 listed as "add if there is
  time":
  - shape + color + text lot markers, labeled buildings, and a lot preview card
  - Find a Building with Recent, and tapping a building on the map as a shortcut
  - Best Lots ranked by walk time, with nearly full lots ranked last and a Best pick
  - "All lots near ___ are full" banner naming the closest lot with space
  - Lot Info with destination, Get Directions and Back to map
  - permit filter, numbers that refresh every minute, and "Updated N min ago"
  - Leaflet bundled locally so the app no longer needs a CDN
  - a test panel (`?test=1`) with a tap log used for usability testing
- **Reflection, usability report and video** for the final milestone.

## What's in this repository

| Folder | What it is |
|---|---|
| [`final-app/`](final-app/) | **Final implementation.** Open `index.html`. |
| [`m2-prototype/`](m2-prototype/) | Milestone 2 runnable prototype (clickable sketches). |
| [`parksmart-app/`](parksmart-app/) | Milestone 1 coded prototype (4 screens, Leaflet). |
| [`tutorial-leaflet/`](tutorial-leaflet/) | Milestone 1 tutorial code, with a README on where it came from. |
| [`docs/`](docs/) | Milestone 1 lo-fi prototype and Milestone 2 writeup. |

## Running the code

No install needed. Open any `index.html` file in a web browser. The final app works
offline apart from the street-map tiles; the older folders load Leaflet online.

## AI disclosure

I used Claude (Anthropic) to help with the prototype code, the READMEs and the
lo-fi prototype sketches.
