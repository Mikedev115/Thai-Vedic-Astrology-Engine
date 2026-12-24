# Chart rules (`app/internal/chart`)

What the package does with raw positions, where each rule comes from, and what changed from the old Python app. It calculates no positions.

**How sure is a source?** Thai rules were checked on the web pages linked below; most are practitioners' sites, not printed textbooks. Chapter numbers of BPHS (Brihat Parashara Hora Shastra) and Phaladeepika are the usual citations and were not checked against the books, except where a page is linked.

## Signs, divisions and boundaries

| Rule | Detail |
| --- | --- |
| Houses | Whole Sign, counted from the lagna of the same wheel. |
| D3 | 0-10° stays, 10-20° goes to the 5th sign, 20-30° to the 9th (BPHS ch. 6). |
| D9 | Movable signs start from themselves, fixed from the 9th, dual from the 5th (BPHS ch. 6). |
| Longitude in D3 and D9 | The part of the sign is stretched to 30°, as in the old app, so the wheel can be drawn from it. |
| Nakshatra and pada | 13°20' and 3°20' from 0° Aries. In D3 and D9 they stay those of the real position. |
| Boundaries | All boundaries are multiples of 3°20'. A longitude is split once into 108 navamsas, and the rest is integer arithmetic. A position within 0.000000001° of a boundary counts as on it, and a position on a boundary belongs to the next part. |

## Lords

Mars 1 8, Venus 2 7, Mercury 3 6, Moon 4, Sun 5, Jupiter 9 12, Saturn 10, **Rahu 11**. Ketu and Uranus rule nothing. Used for houses, เกษตร, ประ and every yoga.

Sources: [maau.app](https://maau.app/learn/planet-standards), [baankhunyai](https://www.bloggang.com/m/viewdiary.php?id=baankhunyai&group=214). Some Thai texts give Aquarius to Saturn, or to both ([maneedee.com](https://www.maneedee.com/astrology/kaset-ucc-nij-pra/), [hippohoro](https://hippohoro.blogspot.com/2015_03_01_archive.html?m=1)).

## Dignities (มาตรฐานดาว)

ประ, นิจ, จุลจักร and เทวีโชค are calculated as the signs opposite เกษตร, อุจจ์, มหาจักร and ราชาโชค, so they cannot disagree.

| Body | เกษตร | อุจจ์ | มหาจักร | ราชาโชค |
| --- | --- | --- | --- | --- |
| Sun | 5 | 1 (10°) | 4 | 3 |
| Moon | 4 | 2 (3°) | 1 | 6 |
| Mars | 1 8 | 10 (28°) | 6 | 2 |
| Mercury | 3 6 | 6 (15°) | 5 | 5 |
| Jupiter | 9 12 | 4 (5°) | 8 | 1 |
| Venus | 2 7 | 12 (27°) | 9 | 4 |
| Saturn | 10 | 7 (20°) | 2 | 8 |
| Rahu | 11 | 8 | 10 | 7 |

- The whole table, opposites and neighbours included, equals the one on [Thai Wikipedia](https://th.wikipedia.org/wiki/โหราศาสตร์ไทย).
- **อุจจาวิลาส** is the sign before อุจจ์ and **อุจจาภิมุข** the sign after it, in D1, D3 and D9. Thai Wikipedia, [pantip.com](https://topicstock.pantip.com/religious/topicstock/2010/12/Y10017099/Y10017099.html) and [zodietcwise](https://zodietcwise.blogspot.com/2022/03/blog-post_13.html) agree, and MyHora shows อุจจาวิลาส the same way. No source found swaps the two.
- อุจจ์ and นิจ: [Thai Wikipedia](https://th.wikipedia.org/wiki/มาตรฐานดาว), maneedee.com.
- มหาจักร: [sana-anong.com](http://www.sana-anong.com/v4/astrology_detail.php?id=2320&catg=1), baankhunyai and hippohoro agree on all eight.
- ราชาโชค: [7horasad.com](https://7horasad.com/?p=347) and baankhunyai agree on all eight. [fengshuithai.com](https://fengshuithai.com/ราชาโชค/) has a different table and says schools differ.
- มหาอุจจ์ and มหานิจ: within 1° of the exact degree, as in the old app. They replace อุจจ์ and นิจ. Sources agree that it depends on the degree but not on the width; one gives 9-12° for the Sun ([apipratchaya](http://apipratchaya.blogspot.com/2011/02/blog-post_27.html)). Rahu has no agreed degree and never gets them.
- มูลตรีโกณ: Indian, not Thai (BPHS ch. 3). Sun 5 0-20°, Moon 2 4-30°, Mars 1 0-12°, Mercury 6 16-20°, Jupiter 9 0-10°, Venus 7 0-15°. Saturn's range is in Aquarius, which is Rahu's here, so it has none.
- มหาอุจจ์, มหานิจ and มูลตรีโกณ appear in D1 only, because stretched degrees are not real ones.
- วรโคตม: same sign in D1 and D9. Shown in D9, for the lagna too.
- **Ketu and Uranus have no dignities.** Sources give them none or contradict each other (Uranus อุจจ์ in Scorpio or Gemini, Ketu in Aquarius or without limit).

## ตนุเศษ (`FindTanuSet`)

1. Count the signs from the lagna to the lagna lord, both included.
2. Count from there to the lord of the sign the lagna lord stands in, both included.
3. Multiply and divide by 7. Remainder 1 to 6 is Sun, Moon, Mars, Mercury, Jupiter, Venus; 0 is Saturn. It is never Rahu.

- Sources: Thai Wikipedia, [maau.app](https://maau.app/learn/tanuset), [baankhunyai.com](https://www.baankhunyai.com/17361905/การหาตนุเศษ), whose worked example is a test.
- A lagna lord standing in the lagna gives 1, the Sun.
- When the lagna lord stands in Aquarius the second count goes to Rahu. A MyHora chart confirms this: with Saturn the result would differ.
- For an Aquarius lagna the first count goes to Rahu. MyHora does this (15 April 2024 02:50 gives Mercury, with Rahu as ตนุลัคน์). Thai Wikipedia uses Saturn, which would give the Sun.

เรือนเกณฑ์ needs no function: it is house 1, 4, 7 or 10 ([pantip.com](https://pantip.com/topic/41717563/desktop)).

## Combustion

Distance from the Sun: Moon 12°, Mars 17°, Mercury 14° (12° retrograde), Jupiter 11°, Venus 10° (8° retrograde), Saturn 15°. Never the Sun, Rahu, Ketu or Uranus. Source: [onlinejyotish.com](https://www.onlinejyotish.com/free-astrology/astrology-lessons/planetary-combustion.php). It is read from the real sky and is the same in D1, D3 and D9.

## Aspects

0° (orb 8), 60° (6), 90° (7), 120° (8), 180° (8), measured on the shorter arc. These are the old app's orbs. A pair has at most one aspect, the closest. Aspects inside a wheel leave out the lagna, as before. `CrossAspects` uses every placement it is given; an orb of 0 or less means the default orbs.

## Vimshottari dasha

BPHS ch. 46. The year is 365.2422 days, as in the old app; other programs use 365.25 or 360, which moves later periods. The first period starts at birth. A tenth main period is added so that the list covers 120 years from birth. All boundaries are exact integers.

## Yogas

Each wheel is judged on its own signs and houses. "Together" means in the same sign.

| Yoga | Rule |
| --- | --- |
| ตนุลัคน์สถิต… | House of the lagna lord. A reading, not a combination; always one per wheel. |
| นระเกณฑ์ | Lagna 3 6 7 9 11; Sun, Jupiter or Saturn in house 1. |
| อัมพุเกณฑ์ | Lagna 4 10 12; Moon, Mercury, Jupiter or Venus in house 4. |
| กีฏะเกณฑ์ | Lagna 8; Mars or Rahu in house 7. |
| ปัสวะเกณฑ์ | Lagna 1 2 5; Sun, Moon, Mars or Jupiter in house 10. |
| อุดมเกณฑ์ | นระ: Mercury, Jupiter, Venus in 1 3 4 7 11. อัมพุ: Mars, Jupiter, Saturn, Rahu in 4 5 9. กีฏะ: Mars, Rahu in 3 7 9 12. ปัสวะ: Sun, Moon, Mars, Venus in 6 10. |
| พินทุบาทว์ | Sun, Mars, Saturn in 5; Mercury 9; Moon, Jupiter 8; Venus 7; Saturn, Rahu 7; Mars, Rahu 8; Moon 11th from Rahu. |
| รุจก ภัทร หังส มาลวย ศศ | Mars, Mercury, Jupiter, Venus or Saturn in เกษตร or อุจจ์ and in house 1 4 7 10. |
| ราชาโยค | Lord of 1 5 9 and lord of 1 4 7 10, two different planets, together in one of those houses, or exchanging houses (BPHS ch. 34). |
| ธนะโยค | Lords of 2 and 11, two different planets, together or exchanging houses. |
| เกษตรสลับเรือน | Two lords in each other's house. Unfavourable when house 6, 8 or 12 is involved. |
| วิปรีตราชาโยค | Lord of 6, 8 or 12 in 6, 8 or 12, its own house included. |
| นิจภังคราชาโยค | A planet in นิจ (Sun to Saturn) whose dispositor and exaltation-sign lord are both in 1 4 7 10 from the lagna or the Moon (Phaladeepika ch. 7). |
| คชเกสรีโยค | Jupiter 1 4 7 10 from the Moon. |
| จันทรมังคลโยค | Moon and Mars together. |
| อธิโยค | Mercury, Jupiter and Venus all 6th, 7th or 8th from the Moon. |
| วสุมดีโยค | Mercury, Jupiter and Venus all in 3 6 10 11, from the lagna or from the Moon. |
| เกมทรุมโยค | None of Mars, Mercury, Jupiter, Venus, Saturn 2nd, 12th or 1 4 7 10 from the Moon. |

- องค์เกณฑ์ and อุดมเกณฑ์: [astroneemo.net](https://www.astroneemo.net/articles/zodiac-15-zodiac-planet.html), [punnapron2013](http://punnapron2013.blogspot.com/2013/11/blog-post_8190.html) and vrdee.com agree fully. [sanook.com](https://www.sanook.com/horoscope/86661/) also lists Saturn for อุดมนระ.
- พินทุบาทว์: vrdee.com and [zodietcwise](https://zodietcwise.blogspot.com/2022/07/blog-post_63.html). Rahu in 8 and the birth-day condition below are only in the second.
- มหาบุรุษ: [ipipek.blogspot.com](http://ipipek.blogspot.com/2015/06/blog-post.html).
- The Indian yogas from ธนะโยค down rest on secondary web pages and the usual textbook wording.

## Compatibility (ashtakoota, 36 points)

Taken from the D1 Moons. By tradition the first chart is the groom. Only varna depends on the order. Saturn rules Aquarius here, because the friendship table has no Rahu.

| Koota | Max | Rule |
| --- | --- | --- |
| Varna | 1 | Water, fire, earth, air signs from high to low; 1 when the groom's is not lower. |
| Vashya | 2 | Quadruped: 1, 2, second half of 9, first half of 10. Human: 3 6 7 11, first half of 9. Water: 4 12, second half of 10. Wild: 5. Insect: 8. Table from [astrotalk.com](https://astrotalk.com/matchmaking/vashya-koota). |
| Tara | 3 | Count the nakshatras both ways, remainder by 9; 1.5 for each that is not 1, 3, 5 or 7. |
| Yoni | 4 | 14 by 14 table from [aaps.space](https://aaps.space/blog/yoni-matching-chart/). |
| Maitri | 5 | Friendship of the sign lords; matches [onlinejyotish.com](https://www.onlinejyotish.com/articles/marriage-matching/english/graha-maitri-kootam.php). |
| Gana | 6 | Same 6, deva-manushya 5, deva-rakshasa 1, manushya-rakshasa 0. |
| Bhakoot | 7 | 0 for 2/12, 5/9 and 6/8, otherwise 7. |
| Nadi | 8 | 0 for the same nadi, otherwise 8. |

No dosha cancellations are applied. Published vashya, yoni and gana tables differ in a few cells; for gana the sources even disagree on which partner gets the better score, so it stays symmetric.

## What changed from the old app

1. มหาจักร, จุลจักร, ราชาโชค and เทวีโชค had wrong signs for most planets. The table is new.
2. Saturn no longer owns Aquarius: no เกษตร there, no ประ in Leo, no มูลตรีโกณ, no ศศโยค.
3. Rahu is นิจ in Taurus. The old table left it empty.
4. มหานิจ is reported.
5. Ketu and Uranus have no dignities.
6. มหาอุจจ์ and มูลตรีโกณ are no longer read from stretched D3 and D9 degrees.
7. Combustion: Mercury 14° instead of 13°, Venus 10° instead of 9°, narrower when retrograde, never Uranus or the nodes.
8. ราชาโยค: the lagna lord was matched with itself, so every chart had one. It now needs two planets.
9. องค์เกณฑ์ and อุดมเกณฑ์: Capricorn is อัมพุ, not จตุบท; Scorpio is only กีฏะ; planets and houses follow the Thai sources.
10. พินทุบาทว์: Mars in 4 is gone, and the houses from the verses are in.
11. อธิโยค and วสุมดีโยค need all three planets instead of one. ธนะโยค needs both lords. นิจภังค์ needs more than a kendra.
12. เกมทรุมโยค ignores the Sun, Rahu, Ketu and Uranus, and a planet in a kendra from the Moon cancels it.
13. An exchange is reported once, not twice.
14. Compatibility is usable. Vashya uses the real groups. Three yoni cells changed from 2 to 1: horse-cow, serpent-buffalo, deer-lion.
15. The dasha list reaches 120 years from birth.
16. A missing, doubled or out-of-range body is an error instead of being skipped.
17. มิตร, ศัตรู and สม are gone. The old table held them, with Mars contradicting itself, but never showed them.
18. อุจจาวิลาส, อุจจาภิมุข and ตนุเศษ are new.

## Dropped

- **อินทภาส and บาทจันทร์**: removed by the owner's decision.
- ลาภะโยค (11th lord in any good house) and the loose ธนะโยค (2nd lord in any good house): no source found for the rule.
- Indian planetary aspects (drishti) and D12: the shared types have no place for them.
- Planetary war and the speed labels (เสริด, มนทร์): not in the shared types.
- The yoga scores and categories: the numbers had no source.

## Open points

- One source says พินทุบาทว์ counts only when the planet rules the birth day. That needs the Taksa birth planet, which this package does not see, so every match is listed and the description mentions it. Without that condition about two charts in three have at least one (measured on random positions).
- The width of มหาอุจจ์, the owner of Aquarius and the dignities of Ketu and Uranus depend on the school. The owner should confirm them.
