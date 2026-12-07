# ParkSmart: final implementation

The final, working version of ParkSmart. It is a phone-sized web app that helps a
student find an open parking lot near the campus building they're going to.

## How to run

Open `index.html` in a web browser. No install or build step is needed. Leaflet is
bundled in `lib/`, so only the street-map tiles need an internet connection. Without
one, the lots, buildings and every screen still work on a blank background.

Page options (add to the end of the address):

| Option | What it does |
|---|---|
| `?hour=10` | Simulate a time of day (0 to 23). 10 AM is the busiest. |
| `?event=arena` | Event night: Lots C, D and E near the Arena are full. |
| `?test=1` | Shows the **Test panel** for usability testing (see below). |

Options can be combined, for example `index.html?test=1&hour=10`.

## What works

1. **Campus Map.** Lot markers show the lot letter and open spots. Status uses color
   **and** shape **and** text (● Open, ▲ Almost full, ■ Full), so it works for
   color-blind users. Building names are labeled on the map.
2. **Lot preview card.** Tapping a lot opens a card over the map with open spots, a
   fill bar, the permit and the walk time, without leaving the map. *See details*
   opens Lot Info; × or tapping the map closes it.
3. **Find a Building.** Type to filter the list. The last 3 buildings you picked are
   listed under **Recent** (saved in the browser). Tapping a building label on the map
   is a shortcut for the same thing.
4. **Best Lots.** The 3 best lots that still have space, ranked by walk time. Lots
   with fewer than 5 spots go last because they may fill before you arrive. The best
   pick is outlined and labeled. Each card has a fill bar.
5. **All lots full.** If every lot within a 4-minute walk is full, a red banner says
   so and names the closest lot that has space.
6. **Lot Info.** Shows where you're going, status, open / total, permit, walk times,
   **Get Directions** (opens Google Maps) and **Back to map**.
7. **Permit filter.** Pick your permit on the map. Lots you can't use are faded and
   left out of Best Lots. Your choice is remembered.
8. **Live updates.** Numbers refresh every minute and every screen shows
   "Updated just now" / "Updated N min ago".

## Test panel (`?test=1`)

For running usability tests. It lets the facilitator set the simulated hour and turn
on event night, and it keeps a timestamped log of every tap. Taps on things that
aren't buttons are flagged **NOT CLICKABLE**, which helps find unexpected actions.
*Download log* saves the log as a text file; *New participant* clears the log, the
recent buildings and the permit so the next person starts fresh.

## Files

| File | What it does |
|---|---|
| `index.html` | The four screens, the preview card and the test panel |
| `style.css` | Layout and colors |
| `data.js` | Lots, buildings, permits and the simulated availability settings |
| `app.js` | Map, availability, ranking, screen switching, recent buildings, test log |
| `lib/leaflet/` | Leaflet 1.9.4 (BSD-2-Clause), from the official release |

## Notes

- **Availability is simulated.** Open spots come from the hour of the day (busiest
  around 10 AM), each lot's capacity, and a small change each minute. No sensors.
- **Coordinates are placeholders.** Replace them in `data.js` with real ones.
- **Walk times** use straight-line distance at about 80 meters per minute.

## AI disclosure

I used Claude (Anthropic) to help write this code and README.
