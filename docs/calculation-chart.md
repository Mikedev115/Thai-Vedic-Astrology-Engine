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

## Poison decanates (ตรียางค์พิษ, `Poison`)

Every sign has one poison decanate, and the decanate decides the kind.

| Kind | Decanate | Signs |
| --- | --- | --- |
| พิษนาค | 1st, 0-10° | 1 6 9 12 |
| พิษครุฑ | 2nd, 10-20° | 2 5 7 11 |
| พิษสุนัข | 3rd, 20-30° | 3 4 8 10 |

- Source: a practitioner's post on [pantip.com](https://topicstock.pantip.com/religious/topicstock/2012/10/Y12820589/Y12820589.html), which has the whole table. [astroneemo.net](https://www.astroneemo.net/index.php/2016-08-07-05-21-50/2016-09-26-02-29-18/49-2010-01-14-07-49-04/1623-2014-06-21-17-12-16.html) compares the Thai rule with the Indian one, and the signs it names for each kind agree. No printed textbook was checked.
- It is read from the real position in D1, for the lagna and every planet, in natal charts, transits and found events. `Placement.Poison` carries it. The full wheel on screen marks the decanates with the same table in `app/frontend/src/lib/geometry.ts`.
- It is only named. It changes no dignity, yoga or score.
- Left out: the heavy middle navamsa (3°20'-6°40' of the decanate) and the effects on dignities, which only the pantip post gives, and นวางค์พิษ, for which no readable table was found.

## Lords

Mars 1 8, Venus 2 7, Mercury 3 6, Moon 4, Sun 5, Jupiter 9 12, Saturn 10, **Saturn and Rahu 11**. Ketu, Uranus, Neptune and Pluto rule nothing.

- Both lords of Aquarius count for the houses a planet rules, for the lords shown in the tables, for เกษตร and ประ, and for ศศโยค.
- ตนุเศษ and the other yogas need exactly one lord for a house and take **Rahu** (see ตนุเศษ below).

The owner decided on two lords on 24 December 2026. Sources disagree: Rahu alone in [maau.app](https://maau.app/learn/planet-standards) and [baankhunyai](https://www.bloggang.com/m/viewdiary.php?id=baankhunyai&group=214), Saturn or both in [maneedee.com](https://www.maneedee.com/astrology/kaset-ucc-nij-pra/) and [hippohoro](https://hippohoro.blogspot.com/2015_03_01_archive.html?m=1).

## Dignities (มาตรฐานดาว)

**This is the owner's table, decided on 24 December 2026.** It is the table of the first version of the program, corrected in two cells by the owner's reference chart: no ราชาโชค for the Moon in Cancer and no ประ for Neptune in Virgo.

| Body | เกษตร | ประ | อุจจ์ | นิจ | มหาจักร | จุลจักร | ราชาโชค | เทวีโชค |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sun | 5 | 11 | 1 (10°) | 7 | 4 | 9 | 3 | 8 |
| Moon | 4 | 10 | 2 (3°) | 8 | 5 | 10 | – | 9 |
| Mars | 1 8 | 2 7 | 10 (28°) | 4 | 3 | 12 | 2 | 10 |
| Mercury | 3 6 | 9 12 | 6 (15°) | 12 | 2 | 1 | 5 | 7 |
| Jupiter | 9 12 | 3 6 | 4 (5°) | 10 | 8 | 3 | 1 | 11 |
| Venus | 2 7 | 1 8 | 12 (27°) | 6 | 11 | 4 | 9 | 6 |
| Saturn | 10 11 | 4 5 | 7 (20°) | 1 | 9 | 5 | 8 | 1 |
| Rahu | 11 | 5 | 8 | – | 2 4 | 9 | 12 | 8 |
| Ketu | 8 | 2 | 8 | 2 | 10 | 4 | 6 | 12 |
| Uranus | 11 | 5 | 8 | 2 | 9 | – | 1 | – |
| Neptune | 12 | – | 10 | 4 | 2 | – | 7 | – |
| Pluto | 8 | 2 | 5 | 11 | 4 | – | 11 | – |

- **It differs from other programs.** The table on [Thai Wikipedia](https://th.wikipedia.org/wiki/โหราศาสตร์ไทย), which MyHora's marks agreed with, puts จุลจักร and เทวีโชค opposite มหาจักร and ราชาโชค, gives other signs for มหาจักร and ราชาโชค, and has อุจจาวิลาส and อุจจาภิมุข in the signs beside อุจจ์. The owner's table has none of that, so every sign is written out in the code.
- The last three planets are marked "(Modern)" on the screen and in the files.
- A planet without any standard shows ปกติ in the wheel tables. ลัคนา and ทศมลัคนา show nothing.
- มหาอุจจ์ and มหานิจ: within 1° of the exact degree. They replace อุจจ์ and นิจ. Sources agree that it depends on the degree but not on the width; one gives 9-12° for the Sun ([apipratchaya](http://apipratchaya.blogspot.com/2011/02/blog-post_27.html)). Rahu, Ketu and the modern planets have no agreed degree and never get them.
- มูลตรีโกณ: Indian, not Thai (BPHS ch. 3). Sun 5 0-20°, Moon 2 4-30°, Mars 1 0-12°, Mercury 6 16-20°, Jupiter 9 0-10°, Venus 7 0-15°, Saturn 11 0-20°.
- มหาอุจจ์, มหานิจ and มูลตรีโกณ appear in D1 only, because stretched degrees are not real ones.
- วรโคตม: same sign in D1 and D9. Shown in both, for the lagna too.

## Neptune, Pluto and the tenth lagna

They are in `Division.Extras`, beside the ten planets and the lagna, with sign, house and standard in D1, D3 and D9. They take no part in yogas, aspects, combustion, ตรียางค์พิษ, dasha, transits or compatibility. Where they stand: [calculation-engine.md](calculation-engine.md).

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

Every match carries its reasons: the steps of the rule with the numbers it used, the houses that take part through their lords, and the bodies it counts from. `Thai` marks ตนุลัคน์สถิต…, องค์เกณฑ์, อุดมเกณฑ์ and พินทุบาทว์; the others are shown as Indian. `Effect` is the effect in short. For ราชาโยค, มหาบุรุษ, นิจภังคราชาโยค and เกษตรสลับเรือน it only says what the yoga is, because no effect has been taken from a book yet.

| Yoga | Rule |
| --- | --- |
| ตนุลัคน์สถิต… | House of the lagna lord. A reading, not a combination; always one per wheel. |
| นระเกณฑ์ | Lagna 3 6 7 9 11; Sun, Jupiter or Saturn in house 1. |
| อัมพุเกณฑ์ | Lagna 4 10 12; Moon, Mercury, Jupiter or Venus in house 4. |
| กีฏะเกณฑ์ | Lagna 8; Mars or Rahu in house 7. |
| ปัสวะเกณฑ์ | Lagna 1 2 5; Sun, Moon, Mars or Jupiter in house 10. |
| อุดมเกณฑ์ | นระ: Mercury, Jupiter, Venus in 1 3 4 7 11. อัมพุ: Mars, Jupiter, Saturn, Rahu in 4 5 9. กีฏะ: Mars, Rahu in 3 7 9 12. ปัสวะ: Sun, Moon, Mars, Venus in 6 10. |
| พินทุบาทว์ | Sun, Mars, Saturn in 5; Mercury 9; Moon, Jupiter 8; Saturn, Rahu 7; Mars, Rahu 8; Moon 11th from Rahu. |
| รุจก ภัทร หังส มาลวย ศศ | Mars, Mercury, Jupiter, Venus or Saturn in เกษตร or อุจจ์ and in house 1 4 7 10. |
| ราชาโยค | Lord of 1 5 9 and lord of 1 4 7 10 together in any house, or exchanging houses (BPHS ch. 34). One planet that rules a trikona and another house that is a kendra makes it alone, such as Jupiter for a Sagittarius lagna. |
| ธนะโยค | Lords of 2 and 11, two different planets, together or exchanging houses. |
| เกษตรสลับเรือน | Two lords in each other's house. Unfavourable when house 6, 8 or 12 is involved. |
| วิปรีตราชาโยค | Lord of 6, 8 or 12 in 6, 8 or 12, its own house included. |
| นิจภังคราชาโยค | A planet in นิจ (Sun to Saturn) whose dispositor and exaltation-sign lord are both in 1 4 7 10 from the lagna or the Moon (Phaladeepika ch. 7). |
| คชเกสรีโยค | Jupiter 1 4 7 10 from the Moon. |
| จันทรมังคลโยค | Moon and Mars together. |
| อธิโยค | Mercury, Jupiter or Venus 6th, 7th or 8th from the Moon, each by itself. |
| วสุมาติโยค | Mercury, Jupiter or Venus in 3 6 10 11 from the lagna, each by itself. |
| เกมทรุมโยค | None of Mars, Mercury, Jupiter, Venus, Saturn 2nd, 12th or 1 4 7 10 from the Moon. |

- องค์เกณฑ์ and อุดมเกณฑ์: [astroneemo.net](https://www.astroneemo.net/articles/zodiac-15-zodiac-planet.html), [punnapron2013](http://punnapron2013.blogspot.com/2013/11/blog-post_8190.html) and vrdee.com agree fully. [sanook.com](https://www.sanook.com/horoscope/86661/) also lists Saturn for อุดมนระ.
- พินทุบาทว์: vrdee.com and [zodietcwise](https://zodietcwise.blogspot.com/2022/07/blog-post_63.html). Rahu in 8 and the birth-day condition below are only in the second.
- มหาบุรุษ: [ipipek.blogspot.com](http://ipipek.blogspot.com/2015/06/blog-post.html).
- ราชาโยค, อธิโยค, วสุมาติโยค and พินทุบาทว์ follow the owner's reference chart since 24 December 2026. The verses for พินทุบาทว์ also name Venus in 7; it is left out. Textbooks want all three benefics for อธิโยค and วสุมาติโยค.
- The Indian yogas from ธนะโยค down rest on secondary web pages and the usual textbook wording.

## Compatibility (ดวงสมพงศ์, `Rule`)

Five Thai rules, each on the wheel it is read on. There is no total: no source gives points. A rule that is not met says nothing, because the sources tell only what is good. A count includes both signs, so the sign itself is 1.

| Rule | Wheel | Met when | Sources |
| --- | --- | --- | --- |
| ลัคนาสมพงศ์ | D1 | The lagnas are 3, 5, 7, 9 or 11 from each other. | [1], [2] with a worked list for Aquarius, which is a test |
| จันทร์สมพงศ์ | D1 | The Moons are in one sign, opposite, or 6 and 8 from each other. | [1]; the example in [3] also calls 6 and 8 good |
| ตนุลัคน์ร่วมลัคนา | D1 | The lagna lord of one stands in the lagna sign of the other. The one whose lagna it is loves the other. | [1]; [4] names the placement |
| กดุมภะร่วมลัคนา | D1 | The lord of house 2 of one stands in the lagna sign of the other. The one whose lagna it is should keep the money. | [1] |
| จันทร์ร่วมนวางค์ | D9 | The Moons share sign, นักษัตรฤกษ์ and navamsa, which is one of the 108 navamsas. | [1] |

[1]: https://www.sanook.com/horoscope/87281/
[2]: https://duangtamra.com/lagna/rasi/kumbh
[3]: https://th.wikisource.org/wiki/คัมภีร์โหราศาสตร์ไทยมาตรฐานฉบับสมบูรณ์/อุทาหรณ์มหาสมพงศ์
[4]: https://zodietcwise.blogspot.com/2021/09/blog-post_18.html

- [1] names the books of เทพย์ สาริกบุตร and พลูหลวง as its source. The books themselves were not checked.
- The house lords are those of ตนุเศษ: one for each sign, Rahu for Aquarius.
- Left out: จันทร์ 3, 4 and 5, where [1] is the only source, tells man and woman apart and is not clear.
- No Thai rule for two people was found for ตรียางค์จักร. The app says so.

## What changed from the old app

The rebuild of 2.0.0 made the changes below. On 24 December 2026 the owner took back 1, 2, 3, 5, 11 (อธิโยค and วสุมาติโยค) and the first half of 18, and changed 8 again.

1. มหาจักร, จุลจักร, ราชาโชค and เทวีโชค had wrong signs for most planets. The table is new.
2. Saturn no longer owns Aquarius: no เกษตร there, no ประ in Leo, no มูลตรีโกณ, no ศศโยค.
3. Rahu is นิจ in Taurus. The old table left it empty.
4. มหานิจ is reported.
5. Ketu and Uranus have no dignities.
6. มหาอุจจ์ and มูลตรีโกณ are no longer read from stretched D3 and D9 degrees.
7. Combustion: Mercury 14° instead of 13°, Venus 10° instead of 9°, narrower when retrograde, never Uranus or the nodes.
8. ราชาโยค: the lagna lord was matched with itself, so every chart had one. It then needed two planets.
9. องค์เกณฑ์ and อุดมเกณฑ์: Capricorn is อัมพุ, not จตุบท; Scorpio is only กีฏะ; planets and houses follow the Thai sources.
10. พินทุบาทว์: Mars in 4 is gone, and the houses from the verses are in.
11. อธิโยค and วสุมาติโยค need all three planets instead of one. ธนะโยค needs both lords. นิจภังค์ needs more than a kendra.
12. เกมทรุมโยค ignores the Sun, Rahu, Ketu and Uranus, and a planet in a kendra from the Moon cancels it.
13. An exchange is reported once, not twice.
14. Compatibility was made usable, and later replaced by the Thai rules above.
15. The dasha list reaches 120 years from birth.
16. A missing, doubled or out-of-range body is an error instead of being skipped.
17. มิตร, ศัตรู and สม are gone. The old table held them, with Mars contradicting itself, but never showed them.
18. อุจจาวิลาส, อุจจาภิมุข and ตนุเศษ are new.

## Dropped

- **อินทภาส and บาทจันทร์**: removed by the owner's decision.
- **The ashtakoota score of 36** (varna, vashya, tara, yoni, maitri, gana, bhakoot, nadi): removed by the owner's decision on 25 December 2026, because it is Indian. Its bhakoot also gave 0 where the Thai rule calls Moons 6 and 8 apart good.
- ลาภะโยค (11th lord in any good house) and the loose ธนะโยค (2nd lord in any good house): no source found for the rule.
- Indian planetary aspects (drishti) and D12: the shared types have no place for them.
- Planetary war and the speed labels (เสริด, มนทร์): not in the shared types.
- The yoga scores and categories: the numbers had no source.

## Open points

- One source says พินทุบาทว์ counts only when the planet rules the birth day. That needs the Taksa birth planet, which this package does not see, so every match is listed and the description mentions it. Without that condition about two charts in three have at least one (measured on random positions).
- The width of มหาอุจจ์ depends on the school. The owner should confirm it.
