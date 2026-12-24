# The sky in three dimensions

Code: `app/frontend/src/lib/space/`. The charts and the Suriyayat positions come from Go; the real sky is worked out here.

## What is true and what is not

- The Sun stands in the middle. Each planet moves on its real ellipse at its real speed (JPL elements, see `astro.ts`).
- The sizes of the orbits are squeezed and the bodies enlarged. So a line from the Earth through a planet does not reach the zodiac at the right place by itself; it bends at the planet and goes on to the true longitude.
- From the Earth ("จากโลก") and with the Earth in the middle ("ยึดโลก") the directions are those of the sky that is chosen.
- With the Earth held in the middle ("ยึดโลก") they are true as well, seen from outside. The distances from the Earth are squeezed (`squeeze`), the Sun is drawn smaller, and the lines are the ways of the planets about the Earth, with their loops.
- A divided chart (นวางค์, ตรียางค์) has no place on the sky, so there is no choice of a wheel here (owner decision, 25 December 2026). A birth is always shown by ราศีจักร, in the panel too; the wheel chosen before comes back with ย่อ.

## ปกติ, พักร, มนท์, เสริด

The colour of an orbit is the pace of the planet as seen from the Earth. There are two skies, each with its own pace:

- **สุริยยาตร์** is the default and the one of the charts. Go works it out (`Paces` in `app/internal/scan/pace.go`), and พักร is the same as everywhere in the program.
- **ลาหิรี** is the real sky, for comparison (`paceOf` in `pace.ts`).

| Word | Rule |
|---|---|
| พักร | speed below 0 |
| มนท์ | forward, slower than the first limit |
| เสริด | forward, at the second limit or faster |
| ปกติ | the rest |

| Planet | มนท์ below, °/day | เสริด from, °/day | Suriyayat speed averaged over |
|---|---|---|---|
| Mercury | 0.90 | 1.70 | the day itself |
| Venus | 0.60 | 1.25 | 15 days before and after |
| Mars | 0.27 | 0.68 | 36 days |
| Jupiter | 0.05 | 0.20 | 23 days |
| Saturn | 0.025 | 0.10 | 20 days |
| Uranus | none | none | |

**Where the limits come from.** The owner chose MyHora on 24 December 2026. MyHora says that it compares with the mean daily speed, and prints dates but no limits. They were read off the dates of its [Lahiri calendar](https://myhora.com/calendar/astro-lahiri-info.aspx?year=2569) (2563, 2567 and 2569), where they explain 99.5-99.9% of the days.

**Why Suriyayat is averaged.** Its speed jumps at every step of the shadow table. How MyHora smooths this is not known. The averages above were fitted to its [Suriyayat calendar](https://myhora.com/calendar/astro-suriyayas-info.aspx?year=2569) (six years) and agree on these shares of the days: Saturn 98%, Jupiter 96%, Mars 94%, Venus 92%, Mercury 81%. `pace_test.go` holds the year 2569 against it.

The old program (tag `v2.0.0`, `get_speed_status`) used 90% and 110% of a mean speed. That rule is no longer used: Venus could never be เสริด.

## Speed

Surfaces are painted once into cube maps (`surfaces.ts`, `skins.ts`), one tile in a frame, and only looked up afterwards. A body that is large on screen gets a sharper map; at most three are kept.
