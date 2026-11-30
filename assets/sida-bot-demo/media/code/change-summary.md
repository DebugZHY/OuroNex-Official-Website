# Change summary — nightly order export timeout

## Symptom

The nightly order export times out on large accounts. On a 50,000-row
account extract (4,033 customer rows, 400 price rules) the export took a
median of **44.55 s** across three runs (40.36 / 44.55 / 45.31 s); with the
nightly window shared by all accounts, the largest accounts miss it
entirely.

## Root cause (from `profile-before.txt`)

cProfile recorded **121,250,101 function calls and 92.5 s** (instrumented)
for one export of 50,000 rows. The cumulative column names two causes, both
per-row work that should have been done once:

```
50500/50001  ...  pricing.py:41(_parse)         86.6 s   <- rules file re-read + re-parsed for EVERY row
50001        ...  {built-in _io.open}            4.6 s   <- 50,001 opens of rules.csv
50000        ...  customers.py:42(lookup)        4.4 s   <- linear scan of ~4,000 customers per row
20050000     ...  csv.py:112(__next__)         63.5 s   <- 20 M csv row reads (the re-parses)
```

`PriceRules.base_price()` re-opened and re-parsed `rules.csv` on every call
(a per-call file read kept so ops hotfixes would land mid-run), and
`CustomerDirectory.lookup()` scanned the customer list linearly on every
row. Together the export cost grew with rows x customers, which is why
only the large accounts timed out.

## The fix (`fix-export-timeout.patch`, 122 changed lines)

- `pricing.py`: parse `rules.csv` **once, at construction**; `base_price()`
  is a dict lookup. A fresh engine is built per run, so a rules edit made
  before the run still applies to that run.
- `customers.py`: build an id **index once at load**; `lookup()` is a dict
  get. The index keeps the first occurrence of each id, so file order still
  decides which row is contractual, exactly as before.
- Two regression guards added: byte-equivalence against a committed
  baseline export, and a linear-scaling check (doubling orders and
  customers must cost about 2x, not 4x).

## Evidence

| Check | Before | After |
|---|---|---|
| Export wall time, median of 3 (50,000 rows) | 44.55 s | 0.13 s (343x) |
| cProfile function calls / cumulative | 121,250,101 / 92.5 s | 450,062 / 0.21 s |
| rules.csv opens per export | 50,001 | 1 |
| Export bytes, sha256 | `5b311788...7da029` | identical |
| Grand total, all runs | 337,843,582.92 | 337,843,582.92 |
| Tests | 17 passed | 19 passed (17 original + 2 guards) |

`test-report.txt` holds both full runs; `benchmark.json` holds every timing.

## Risk and rollback

The fix touches only how the export reads its two reference tables; no
output column, rounding, tie-breaking or CLI behaviour changed, and the
50,000-row output is byte-identical. Rollback is `git revert` of the single
fix commit (or un-applying `fix-export-timeout.patch`); the original tests
pass on both versions, so reverting is safe apart from the timeout
returning. Residual risk: the per-run rules snapshot means an edit made
mid-run now lands in the next run instead of the current one — noted in the
module docstring; the nightly job already starts after ops sign-off.
