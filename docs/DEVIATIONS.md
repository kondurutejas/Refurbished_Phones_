# Deviations from Original Draft PDR

All deviations below were decided by the project owner on 2026-12-09.

1. **Catalog size (2 phones instead of 15–20)**
   - **Decision:** Launch catalog contains exactly two phones: Apple iPhone 15 (`apple-iphone-15-us`) and Samsung Galaxy S23 Ultra (`samsung-galaxy-s23-ultra-us`), US market.
   - **Implementation impact:** Data schema, selectors, URL restoration, and takeaway generation remain fully data-driven so adding new records requires no code changes.

2. **Same-grade pair release item deferred**
   - **Decision:** The original release checklist item requiring a same-grade pair with a documented battery-repair difference cannot be met with two phones of different scores (7/10 vs 4/10).
   - **Status:** Deferred until additional phone records are added to the catalog.
   - **Testing:** Synthetic fixtures labelled `FICTIONAL` are used exclusively in automated unit/integration tests to verify same-score logic, rubric-version mismatches, missing grades, and incomplete tool lists. They are strictly excluded from the shipped production bundle.

3. **Grade display uses five-band label on a bench rule as primary display**
   - **Decision:** Instead of showing the bare `0–10` number as the headline, the primary display is a five-band editorial reading aid (`Low`, `Limited`, `Fair`, `Good`, `Very good`) plotted on a horizontal bench rule, with the iFixit score, scale, rubric version, and source link always shown beneath it.
   - **Details:** Published in `/docs/GRADE-MAPPING.md` and on the About and Sources page.

4. **Delegated approval of launch records**
   - **Decision:** Both launch records are treated as owner-approved on `2026-12-09` by explicit delegation, stored as `approval: { by: "owner", basis: "delegated 2026-12-09" }`.

5. **Global coverage (all countries, not US-only)**
   - **Decision:** Removed the US-only market restriction from the UI, schema, and shareable URLs so the comparison applies to refurbished-phone buyers in all countries.
   - **Implementation impact:** `market` in `src/data/phones.json` is set to `"Global"`, UI labels read `"All countries"`, and `shareUrl` omits `&market=US`.
