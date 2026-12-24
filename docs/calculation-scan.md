# Transit scanner

Code: `app/internal/scan`. Standard library only. Positions come from `engine.Positions` and nothing else.

| Function | Result |
| --- | --- |
| `Run(ctx, request, progress)` | Every sign ingress and every station (retrograde, direct) of the chosen bodies from `From` to `To`, both included, in time order |
| `Sky(time)` | The same ten bodies without a natal chart: no houses, lordships or aspects |
| `Path(from, step, count)` | Longitudes only, at even steps, for the moving picture on screen |
| `At(natal, time)` | The transit chart of one moment: ten bodies with houses and lordships from the natal lagna, and their aspects to the natal planets and natal lagna |

Errors: `ErrNoBodies`, `ErrBody` (unknown, or the lagna), `ErrDuplicate`, `ErrOrder`, `ErrTooLong` (more than 120 years), `ErrNatal`, `engine.ErrRange`, and those of `engine.Moment` for the birth.

## Event time

An event is on a whole UTC minute: the body is in the old state one minute before and in the new state at that minute. The event's `Transit` is `At` of the same minute, so its degree always agrees with the event. Because Suriyayat positions step by several arcminutes, a body may already be a few arcminutes past the boundary.

## Merging

The Suriyayat rules drop remainders, so a planet can cross one boundary many times. Changes that follow each other within a set time form one group:

- If the body ends the group in the state it began with, nothing is reported.
- Otherwise there is one event, at the **last** change of the group. From that minute the body stays in the new sign or direction. In the hours before it the chart may already show the new sign for a while.

| | Group if within | Longest flutter | Shortest real stay |
| --- | --- | --- | --- |
| Sign | 36 hours | 1.38 days (Uranus) | 1.56 days (Mercury) |
| Station | 15 days | 12.6 days (Mars) | 19.5 days (Mercury retrograde) |

The last two columns were measured on all bodies over 1600-2400: the limits sit in a natural gap. A few days would not do for stations, because Mars can pause twice at one station (engine note 2); about 52 of its 750 stations in 800 years are like that. For them the reported time can be up to 13 days after the first pause. A group of Mars crossings at a sign boundary can last up to 14 days when Mars stands still there. In 800 years 38 short visits to a sign were undone within 36 hours and are not reported.

The search starts 30 days before `From` and ends 15 days after `To`, so an event does not depend on the period asked for. Only in the last days of the engine's range (1600-2400) is that margin cut short.

## Step sizes

The search does not use a fixed step. At each sample it works out how long nothing can happen, and jumps that far:

- Sign: (distance to the nearest boundary − jump) ÷ top speed.
- Station: |speed| ÷ turn.
- All bodies except the Moon and Ketu move only when the mean Sun moves an arcminute (about every 25 minutes), so the search goes at least that far for signs.

Otherwise it moves one minute. This finds every crossing, however short, as long as the limits hold. "Jump" covers rounding, the day boundary and the new year.

| Body | Top speed ′/day (measured) | Jump ′ (measured) | Turn °/day² (measured) |
| --- | --- | --- | --- |
| Sun | 64 (61.4) | 6 (4.0) | - |
| Moon | 900 (858) | 8 (5.4) | - |
| Mars | 54 (49.4) | 34 (25.5) | 0.55 (0.424) |
| Mercury | 125 (114.8) | 10 (6.9) | 1.0 (0.768) |
| Jupiter | 17 (15.0) | 6 (4.0) | 0.15 (0.105) |
| Venus | 85 (78.4) | 26 (18.9) | 0.8 (0.588) |
| Saturn | 9.5 (8.3) | 6 (4.0) | 0.08 (0.059) |
| Rahu | 3.6 (3.2) | 3.5 (2.0) | - |
| Ketu | 32.5 (31.8) | 2 (1.0) | - |
| Uranus | 2.8 (2.4) | 5 (3.7) | 0.02 (0.015) |

Measured minute by minute over 160 days of each year 1600-2399, new year included. The Sun and Moon never turn back; Rahu and Ketu never turn forward.

## Checks

- Committed tests compare the search with every single minute of about three years: the same crossings and the same events. They also check the limits and the 25-minute rule on those minutes.
- The same comparison was run once on 15 periods of three years between 1601 and 2399, with no difference.

## Speed

Intel i5-14450HX, 16 threads, other work running: Jupiter, Saturn, Rahu and Uranus over 10 years 0.04 s; all ten bodies over 120 years 3.4 to 7.5 s, and 14 s on 4 threads. Nearly all of it is `engine.Positions` (about 9 µs), which always computes ten bodies.
