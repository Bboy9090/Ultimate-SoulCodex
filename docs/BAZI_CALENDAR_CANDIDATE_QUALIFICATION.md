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
