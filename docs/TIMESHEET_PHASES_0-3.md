# Box Estimator: genuine hours, Phases 0 to 3 (reconstructed, with ranges)

There is no time log. These figures are reconstructed from the project history, the dates of the work and the run times of the automatic workers ("agents"). Treat them as estimates (about plus or minus 20 percent). The owner should replace them with his own real figures where he knows better before anything is sent to the company.

## The four kinds of time
- **Elapsed (clock):** start to finish, including waiting for tests and agents.
- **Developer hands-on (me):** planning, reading every agent report, deciding, merging, fixing conflicts, running and reading checks, talking with the owner. Waiting is excluded.
- **Owner hands-on:** decisions, approvals, the DNS record, the Supabase editor session. Time away is excluded.
- **Agents (machine, parallel sum):** the sum of what each automatic worker ran, counting parallel workers separately. Much of it overlapped, so it fits inside the elapsed time. A few run times in the notes are unreliable (the session restarted); those are estimated.

## By phase

| Phase | Elapsed | Developer hands-on | Owner hands-on | Agents (machine) |
|---|---|---|---|---|
| 0. Setup (move and split the prototype) | 0.5 h | 0.5 h | 0.1 h | none |
| 1. Audit (about 140 problems found) | 1 h | 0.7 h | 0.3 h | about 0.7 h |
| 2. Fix the prototype (clean-up, correct money, new look, security, roles, 4 testers, fixes) | 20 to 24 h | 12 to 14 h | about 2 h | about 28 h |
| 3. Shared data, login and roles (so far) | 12 to 14 h | 7 to 9 h | about 1.5 h | about 12 h |
| Preparation for Phases 3 and 4 (design, deploy files, security tools) | inside the rows above | inside the rows above | none | about 5 h |
| **Total up to now** | **35 to 40 h** | **21 to 25 h** | **about 4 h** | **about 45 h** |

Developer plus owner hands-on together: about **25 to 29 hours**.

## By day (hands-on, developer plus owner)

| Date | Phase | Work | Hours (est.) |
|---|---|---|---|
| 8 Oct | 0 and 1 | Prototype received, saved untouched, split into files, full problem report, first estimate | 3.5 |
| 14 Oct | 2 | Repair plan and decisions; old and duplicate code removed; money calculations repaired; quotes, invoices, payments rebuilt; new look started | 7.5 |
| 15 Oct | 2 | New look finished; security work; four testers and about 80 fixes; price tables made fast; release package; company address (DNS) set up and checked | 8.5 |
| 16 Oct | 3 | Plan and safety rules; database design (7 parts); server programs (94 functions); real login; screens moved to the server; checks and merges | 7.5 |
| | | **Total hands-on up to now** | **about 27** (range 25 to 29) |

## Not included above
- The remaining Phase 3 work: about 6 to 10 hours elapsed (about 3 to 5 hours of developer hands-on, about 1 hour of owner hands-on, about 10 hours of agents running in parallel).
- Phase 4 (put it on the company's server): about 3 to 4 hours.
- Phase 5 (real data and the company's test): about 6 to 10 hours plus the company's own time.

## If a number under 22 hours is required
That is only possible by changing what is counted (for example "developer hands-on without review and merge time"). It would be a choice of definition, not a measurement. If used, the definition must be written next to the number.
