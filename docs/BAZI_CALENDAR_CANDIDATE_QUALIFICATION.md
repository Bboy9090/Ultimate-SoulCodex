# BaZi calendar candidate v1 — qualification boundary

Status: isolated calculation candidate. Production registry remains unavailable, and the historical calculator is not activated or replaced in any live route.

Inputs: explicit UTC instant already resolved by a trusted birth-time process, IANA civil timezone, explicit midnight or 23:00 Zi rollover. Gregorian years 1901–2099. Missing/ambiguous wall times must be resolved upstream; no guess. No true-solar-time correction or Chinese lunisolar date conversion. Li Chun solar year is intentionally distinct from the official lunar new year.

Methods: continuous sexagenary cycle anchored to 2000-01-07 Jia-Zi; solar apparent longitude from existing astronomy-engine dependency; Li Chun at 315°, twelve jie at 30° intervals; HKO stem/branch month and hour tables. Counts of eight visible stem/branch elements are not strength/balance, luck or hidden-stem claims. An explicit 0.05° guard withholds solar year/month near a jie; the guard is conservative but not yet independently qualified over the supported range.

Reference fixtures (public calendar dates, not private profiles):
- HKO tables 2–5: https://www.hko.gov.hk/en/gts/time/stemsandbranches.htm
- HKO explanation of Li Chun vs lunar-year change: https://www.weather.gov.hk/en/education/astronomy-and-time/time-service/00506-what-year-is-it-today.html
- Day-cycle anchor: https://www.chinese-almanac.com/wnl/20000107.html ; independent 1949 anchor and formula: https://kuangchujia.com/data-methods/julian-day/en/
- Public day vectors: https://pillarwise.io/bazi-chart/1990/09/17 ; https://pillarwise.io/bazi-chart/2024/02/03 ; https://pillarwise.io/bazi-chart/2024/02/05
- Solar term instants 2024: https://www.waishihui.com/solar-terms/2024 (Li Chun 08:27 UTC; White Dew 03:11 UTC, rounded to minute).
- Astronomy Engine JavaScript method: https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md

Reference tests cover arithmetic, selected solar boundaries, calendar conventions, historical day references and missing/invalid inputs. Independent comprehensive term-instant comparisons, historical IANA boundary corpus, true solar time, unknown-time range admission, lunar calendar conversion if offered, and caller/provenance integration remain blockers. Do not use this candidate to generate personality content or claim full Four Pillars qualification. No dependency, billing, store, or synthesis changes.

## Additional candidate: apparent solar clock and independent annual corpus

The original civil-clock method remains unchanged. The additional explicit apparent-solar-clock candidate uses the Sun's observer hour angle (12h + local apparent hour angle) as described by USNO, https://aa.usno.navy.mil/faq/eqtime, and Astronomy Engine's HourAngle function. Longitude is east-positive, range [-180,180), latitude ±60°, sea-level observer. Local mean time selects the nearest apparent date; no guessed timezone or UTC offset. The result records both civil and apparent clock conventions. A two-minute guard withholds uncertain day/hour boundaries. The selected day-rollover convention applies to the selected clock, not to both at once.

24 independent jie instants from official HKO annual tables, each tested three hours before, at the rounded published minute, and three hours after:
- https://www.hko.gov.hk/en/gts/astron2015/Solar_Term_2015.htm
- https://www.hko.gov.hk/en/gts/astron2016/Solar_Term_2016.htm

Eight numerical apparent-clock reference cases generated independently using installed Swiss Ephemeris 2.10.03 Python binding: swe.julday(UTC Gregorian date), swe.time_equ(jd)*86400 seconds, add longitude*240 seconds. Includes 1901, 1949, 2000, 2024, 2099 and date-line cases. Test tolerance 15 seconds; no Swiss runtime dependency. This validates selected numerical samples, not historical timezone accuracy or all day/hour boundaries.

The two candidates both retain qualified:false. No production registry promotion, profile migration, unknown-time inference or lunisolar date conversion.

## Wave 29 — non-jie controls and UTC range
The civil and apparent-clock candidates now require both the source UTC year and applicable local calendar dates to remain in 1901–2099; a civil zone cannot admit an out-of-range UTC instant. Numeric offset strings are not accepted as IANA zone identifiers. Named Etc/GMT identifiers remain supported.
Added twelve independent HKO published major-term (zhongqi) instants for 2026 from https://www.hko.gov.hk/en/gts/astron2026/files/2026SolarTerms24.pdf (table visually inspected). These are distinct from the twelve jie which define Four Pillars month transitions. Tests compare 12 rounded reference instants and exercise -3/0/+3h in Hong Kong, New York and Kiritimati (108 cases), requiring unchanged expected year/month and no jie guard; at published instants angular tolerance is 0.01 degrees. Reference dates include the published December term, a forecast as of this audit. Added negative UTC/civil date-edge and offset-string tests. No new ephemeris or historical timezone accuracy claim; exact-head test execution pending.
