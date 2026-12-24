# Taksa (ทักษา) calculation

Code: `app/internal/taksa`. Source numbers in brackets refer to the list at the end.

## Table

Clockwise order: Sun 1, Moon 2, Mars 3, Mercury 4, Saturn 7, Jupiter 5, Rahu 8, Venus 6 [1][2].

Places, counted clockwise from the birth planet: บริวาร, อายุ, เดช, ศรี, มูละ, อุตสาหะ, มนตรี, กาลกิณี [1][2][3].

## Birth day

- Births before sunrise belong to the previous weekday [1][4][5].
- Wednesday 18:00 until sunrise on Thursday belongs to Rahu [1][2][4][5].

**Sunrise or 06:00?** Sources explain the rule as sunrise but apply it with fixed hours: 06:00 to 18:00 is day, the rest is night [1][2][4][5]. The default is therefore the fixed clock.

| Call | Day starts | Night starts |
| --- | --- | --- |
| `Read(birth, DayStart(birth))` (default) | 06:00 | 18:00 |
| `ReadTrueSun(birth, lat, lon)` | real sunrise | real sunset |
| `Read(birth, sunrise)` | the time passed in | 18:00 |

The choice matters only near the edges. In Bangkok on 21 December the sun rises at 06:36, so a birth at 06:20 is that day by the clock and the day before by the real sun.

Other views:

- Some modern practitioners change the day at midnight [6]. Not used.
- Siam Astro offers 06:00 converted to the local time of the province, for its lagna calculation [7]. Not used.
- One page splits Wednesday at noon [8]. It contradicts all the others. Not used.

Sunrise and sunset use the NOAA formulas, after Meeus [9], with the sun's centre 90.833° from the zenith. Tests compare 24 times for Bangkok and Chiang Mai with timeanddate.com [10], all within 2 minutes. Where the sun does not rise or set, the functions return `ErrNoSunEvent`.

## Letters

| Planet | Letters |
| --- | --- |
| Sun | อ and all vowels, with ฤ ฤๅ ฦ ฦๅ |
| Moon | ก ข ฃ ค ฅ ฆ ง |
| Mars | จ ฉ ช ซ ฌ ญ |
| Mercury | ฎ ฏ ฐ ฑ ฒ ณ |
| Saturn | ด ต ถ ท ธ น |
| Jupiter | บ ป ผ ฝ พ ฟ ภ ม |
| Rahu | ย ร ล ว |
| Venus | ศ ษ ส ห ฬ ฮ |

Sources: [1][2][3][4][5][11]. Disagreements:

- **ฃ ฅ**: most tables leave them out. Two list them with the Moon [8][11].
- **ฮ**: with Venus in [2][3][4][8]. Left out in [1][5][11].
- **ฤ**: with the Sun in [8]. With Rahu in [12], which also lists อ under both the Sun and Venus. Used: the Sun. ฤๅ ฦ ฦๅ follow ฤ.
- **ฎ**: missing for Mercury in one table [13]. All the others have it.

### Checking a name

- Every written consonant and vowel sign counts, in any position. An unwritten vowel, as in คน, does not count.
- Tone marks do not count [8]. ั and ์ do not count: they are allowed even for a Monday birth [1][3] (์ is only in [3]).
- `FirstConsonant` skips a leading vowel, so เกษม starts with ก. The เ still counts as a vowel.
- Vowels are reported on อ, as printed tables do: ี becomes อี.

No source found for these, so they are our choices:

- ็ ฯ ๆ do not count.
- A consonant silenced by ์ still counts.
- ย ว อ count as letters when they are part of a vowel, as in เมีย and ตัว.

## Yearly Taksa (ทักษาจร)

**This is the owner's rule, decided on 24 December 2026.** `CycleNine`:

1. Use the running age (อายุย่าง). Age 1 is the birth planet.
2. Move one cell clockwise each year, through all eight planets.
3. The ninth year is in the centre. Then the round starts again at the birth planet. This is the same for every birth day.
4. In a centre year, Jupiter stands in as บริวารจร.

So the centre years are the running ages 9, 18, 27 and so on for everybody. A Sunday birth is in a Mars year at the running age 21 and in a Mercury year at 22, as in the owner's reference chart.

- `TaksaAge.Body` is the planet of the year, which becomes บริวารจร. `TaksaAge.Place` is its natal place.
- `Places(age.Body)` gives the whole table of that year, including กาลกิณีจร.
- `IsCentreYear` tells a centre year from a real Jupiter year. `model.TaksaAge` has no field for it.

Disagreements:

- **Where the centre comes**: the published rule [14][15][16][17][18] also counts nine years, but goes into the centre after the Sun and then on to the Moon. For a birth on Sunday that is the second year, on Monday the ninth. The two rules are the same for a Monday birth. For the other days they agree in each round up to the year of the Sun. The program used the published rule before.
- **Eight-year cycle**: one page divides by 8, with no centre [19]. Its worked example does not match its own table. Available as `CycleEight`.
- **Wednesday night**: [14] places Rahu at บริวาร but starts the yearly count from Mercury. [15] starts from 8 (Rahu), and so does [20], which notes that its textbook does not say. Used: Rahu, like every other day that starts from its own planet.

## Weighted life periods (ทักษาเสวยอายุ)

`LifePeriods` is separate from the yearly count [4][21][22][23].

- Years: Sun 6, Moon 15, Mars 8, Mercury 17, Saturn 10, Jupiter 19, Rahu 12, Venus 21. Total 108.
- The birth planet rules first, for its full length from birth. The rest follow clockwise.
- Inner periods (ดาวแทรก) start with the ruler. Length = ruler's years × inner planet's years ÷ 108.
- After 108 the cycle starts again [21]. The function returns one cycle.

Results are ages, not dates, because sources differ on the length of a year. One project follows a textbook table that uses 12 months of 30 days [20].

`Changes` gives dates for the event reports. Whole ages fall on birthdays. An inner period takes its part of the days between two birthdays, so its date is approximate.

## Sources

How they were read: [1], [16] and [23] as original text. The others through an automated page reader, so exact wording was not checked there. Most are websites, not textbooks. The Pali-based table and older books were seen only as quoted in [1].

1. [อำนาจ ปักษาสุข, ตำราทักษากับการตั้งชื่อของคนไทย, วรรณวิทัศน์ 13 (2556)](https://so06.tci-thaijo.org/index.php/VANNAVIDAS/article/download/48400/40209/), quoting โสฬสเวท (2525) on the day and the Royal Institute on the letters
2. [thaibabyname.com, ภูมิทักษา](https://www.thaibabyname.com/astrology_mahataksa.asp)
3. [sanook.com, ตั้งชื่อตามหลักทักษาปกรณ์](https://www.sanook.com/horoscope/238457/)
4. mutelism.com, [กาลกิณี](https://mutelism.com/%E0%B8%9A%E0%B8%97%E0%B8%84%E0%B8%A7%E0%B8%B2%E0%B8%A1/%E0%B8%81%E0%B8%B2%E0%B8%A5%E0%B8%81%E0%B8%B4%E0%B8%93%E0%B8%B5/) and [มหาทักษา](https://mutelism.com/%E0%B8%A1%E0%B8%AB%E0%B8%B2%E0%B8%97%E0%B8%B1%E0%B8%81%E0%B8%A9%E0%B8%B2/)
5. [duangtamra.com, พุธกลางคืน](https://duangtamra.com/wan/phut-klangkhuen)
6. [maneedee.com, พุธกลางวัน พุธกลางคืน](https://www.maneedee.com/astrology/wednesday-day-vs-night/)
7. [siamastro.com](https://siamastro.com/)
8. [thaksa.ai, กาลกิณี](https://thaksa.ai/kalakini)
9. [NOAA solar calculation details](https://gml.noaa.gov/grad/solcalc/calcdetails.html)
10. timeanddate.com, [Bangkok](https://www.timeanddate.com/sun/thailand/bangkok) and [Chiang Mai](https://www.timeanddate.com/sun/thailand/chiang-mai)
11. [Sarakadee, มหาทักษา ๓๒](https://www.sarakadee.com/2025/04/30/wakdej/)
12. [indyposts2017, ทักษาปกรณ์](https://indyposts2017.wordpress.com/2019/01/28/%E0%B8%97%E0%B8%B1%E0%B8%81%E0%B8%A9%E0%B8%B2%E0%B8%9B%E0%B8%81%E0%B8%A3%E0%B8%93%E0%B9%8C/)
13. [horasatthai.com, ตั้งชื่อตามมหาทักษา](https://horasatthai.com/articles/tang-chue-tam-maha-taksa)
14. [sana-anong5, หลักทักษา ตอนที่ ๓](https://sana-anong5.blogspot.com/2015/11/blog-post_49.html)
15. [vrdee.com, วิธีการนับทักษาจร](https://www.vrdee.com/vrdeehoro/%E0%B8%A7%E0%B8%B4%E0%B8%98%E0%B8%B5%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%99%E0%B8%B1%E0%B8%9A%E0%B8%97%E0%B8%B1%E0%B8%81%E0%B8%A9%E0%B8%B2%E0%B8%88%E0%B8%A3/)
16. [joop-astro, กลวิธีการนับทักษา](http://joop-astro.blogspot.com/2011/07/blog-post_6023.html)
17. [horocrystal, ทักษา](https://horocrystal.blogspot.com/2015/03/blog-post_88.html)
18. [zodietcwise, ภูมิทักษา ตอน ๒](https://zodietcwise.blogspot.com/2020/03/blog-post_48.html)
19. [vzmart.com, ทักษาจร](https://www.vzmart.com/274/)
20. [Lucifer-911GT/suriyayatra issue 5](https://github.com/Lucifer-911GT/suriyayatra/issues/5)
21. [hora.in.th, เทวดาเสวยอายุ](https://www.hora.in.th/thewada)
22. [horasatthai.com, มหาทักษา](https://horasatthai.com/horasat/maha-taksa)
23. [punnapron2013, พระเคราะห์เสวยอายุ](http://punnapron2013.blogspot.com/2013/11/blog-post_4306.html)
