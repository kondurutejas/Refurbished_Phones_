# Product Design Requirements: Phone Repairability Comparison Website

Version 2, 9 December 2026. PDR means Product Design Requirements. This version replaces the first draft and records the owner's decisions: a two-phone catalog, a band-based grade display, the US market and iFixit as the single grading source.

## 0. Release decisions

| Decision | Choice | Reason |
| --- | --- | --- |
| Launch market | United States | A manufacturer may list a battery in one country and not in another, so one market is fixed before data collection. |
| Grading source | iFixit smartphone repairability score (0 to 10, rubric v1.6 for both launch phones) | One source keeps comparisons explainable. The scores are published on iFixit's own pages. |
| Catalog | Two phones: Apple iPhone 15 and Samsung Galaxy S23 Ultra | The owner chose one iPhone and one Samsung. The standard Galaxy S23 has no iFixit score, so the Ultra is used. |
| Grade display | Five-band label on a "bench rule", with the iFixit number as an evidence line | The owner wants something other than a bare 0 to 10 score. The source number is never hidden or changed. |
| Visibility | Private while building, switchable to public | Access is enforced at the host edge. |
| Hosting | Cloudflare Pages with Cloudflare Access | Edge rules, access control and rate limits in one place. Current free-plan limits must be checked before launch. |
| Accent colour | Oxidized brass | Fits the repair-bench mood. Contrast must pass WCAG AA. |
| 3D phones | Procedural models | No external model licence to clear. |
| Legal and contact | No analytics, no forms, no contact details | No cookie banner, Terms, Privacy page or tel/mailto links are needed. Revisit if any of these are added. |

## 1. Product purpose

The site helps buyers choose a refurbished phone they can keep using for longer. It pairs each model's overall repairability grade with the practical details of replacing its battery. Buyers can see whether the manufacturer lists a battery, which tools the repair guide calls for, and where to read the instructions.

The product succeeds when a buyer can say: "Both phones fit my budget. I understand what it would take to replace each battery, and I know which difference matters to me."

## 2. Target user and core scenario

The primary user is a refurbished-phone buyer who has already narrowed their choice to two models. They expect the battery to wear out eventually and have little experience reading repair scores or tool names.

**Launch scenario.** A buyer compares an iPhone 15 and a Galaxy S23 Ultra. The iPhone 15 has the higher overall grade, yet its battery guide names two manufacturer-specific drivers (a P2 pentalobe and a tri-point Y000). The Galaxy S23 Ultra has the lower, provisional grade, and its guide names a Phillips #00 driver. The buyer learns that the overall grade and the battery tools point in different directions, then opens either guide to check.

**Second buyer.** Someone who plans to pay a technician may care more about whether the manufacturer lists a battery than about tools. The interface supports either decision and never names a universal winner.

## 3. First-release scope

| Included | Deferred |
| --- | --- |
| Curated catalog of two phones with source links on every fact | Larger catalog, open catalog, user-submitted records |
| Two-model comparison showing the exact model and variant | Comparisons of three or more phones |
| Overall grade as a band, plus iFixit value, rubric version and provisional flag | An original scoring algorithm |
| Manufacturer battery listing status for the US | Live inventory, repair prices, other markets |
| Required battery tools and a model-specific guide link | Screens, cameras, charging ports |
| Mobile-friendly comparison and shareable link | Accounts, saved profiles, seller recommendations |
| 3D scroll story with static fallbacks | Photographic or licensed 3D assets |

## 4. How grades work

An overall repairability grade summarizes how easily a model can be repaired under one scoring method. A battery comparison describes one specific repair. The site shows both and explains their different scopes once, near the grade.

### 4.1 Source rules

- Grades come only from iFixit's own pages. Blog posts, aggregators and public datasets are not sources, because they disagree with each other and go out of date.
- Scores change. iFixit raised the iPhone 15 from 4/10 to 7/10 after Apple released its Repair Assistant software. Every record stores the value, the rubric version, the date checked and a link to the page it came from. A re-check that finds a different value is flagged for review.
- A provisional score is labelled "Provisional". iFixit assigns provisional scores to some phones until the maker publishes manuals and parts.

### 4.2 Band display

The headline grade is a five-band label drawn on a horizontal "bench rule" with a marker. The band mapping is an editorial reading aid. It does not change iFixit's score, and the iFixit value always appears beneath it.

| iFixit score | Band |
| --- | --- |
| 0 to 2 | Low |
| 3 to 4 | Limited |
| 5 to 6 | Fair |
| 7 to 8 | Good |
| 9 to 10 | Very good |

The mapping is published on the About page and in the repository. Provisional scores use a hollow marker and the word "Provisional". Meaning never depends on colour alone.

- **Where does the grade come from?** Show iFixit, the original value (for example 7/10), the rubric version and a link to the rubric.
- **When can the site say "same score"?** Only when source, scale, rubric version and value all match.
- **Can two phones share one bench rule?** Only when source, scale and rubric version match. Otherwise draw separate rules.
- **What if there is no published grade?** Show "Overall grade unavailable". The battery rows stay visible.
- **Does the grade describe the individual phone for sale?** No. Label it "Model-level grade, not battery difficulty". Condition and battery health of a specific unit come from the seller.
- **Can the site rank phones?** No. It never says better, worse or winner.

## 5. Main user journey

1. **Land on the default comparison.** The page opens on iPhone 15 and Galaxy S23 Ultra.
2. **Change a phone.** Two selectors show the full model name and variant. The same phone cannot be chosen twice, and changing one phone keeps the other.
3. **Read the takeaway.** One factual sentence, built from verified fields, names a difference in the battery tools or listing. It never recommends.
4. **Inspect the rows.** Both phones appear under the same row labels.
5. **Check the evidence.** Each row links to the source it uses.
6. **Share.** A copied URL restores both phones and the market.

## 6. Comparison screen

The top shows the two phones, the market and one takeaway. The table below answers the buyer's questions in order.

| Row | iPhone 15 | Galaxy S23 Ultra |
| --- | --- | --- |
| Overall repairability | Good · iFixit 7/10 · rubric v1.6 | Limited · Provisional · iFixit 4/10 · rubric v1.6 |
| Manufacturer battery listing | Not yet verified | Not yet verified |
| Required battery tools | P2 Pentalobe Screwdriver iPhone, Tri-point Y000 Screwdriver, and others in the guide | Phillips #00 Screwdriver, and others in the guide |
| Battery repair guide | iFixit guide for the iPhone 15 | iFixit guide for the Galaxy S23 Ultra |
| Sources last checked | Date shown per field | Date shown per field |

On mobile, each question heading is followed immediately by both phones' answers, so the buyer never scrolls through one phone's whole profile first.

**Takeaway rule.** The sentence is generated from data and never hard-coded. A tool difference is stated only when both tool lists are marked complete. A second line about the overall grade and the battery tools pointing in different directions appears only when the data supports it.

## 7. Functional requirements and acceptance criteria

- **FR-01 Search and select exact models:** Searching part of a model name returns matching entries. Variants such as Standard and Ultra are distinguishable before selection.
- **FR-02 Compare two distinct models:** Choosing a second model opens the comparison. Changing either model updates every row and the takeaway while keeping the other. The same model cannot be chosen twice.
- **FR-03 Explain each grade:** The buyer can see the source, the scale, the rubric version and the provisional flag, and can reach the rubric from the grade row. A missing grade has an explicit status.
- **FR-04 Show battery listing evidence:** "Listed by manufacturer" links to a manufacturer or authorized-store page that identifies the model for the US. Without that page the status is "Not yet verified".
- **FR-05 Show required tools:** Use the guide's exact tool names. Separate required tools, optional tools and consumables such as adhesive.
- **FR-06 Link to the repair guide:** The guide covers battery replacement for the selected model. The publisher is shown.
- **FR-07 Generate an evidence-based summary:** The summary uses verified fields only and suppresses tool claims when either list is incomplete.
- **FR-08 Handle incomplete information:** Unknown values show a plain-language status. A missing source never becomes a claim that a part or tool is unnecessary.
- **FR-09 Restore a shared comparison:** A copied URL restores both models and the market. An invalid model identifier shows a clear recovery option.
- **FR-10 Support accessible comparison:** Selecting models and opening sources work by keyboard. Screen readers can tie each value to its phone and row. Grades and statuses are understandable without colour.
- **FR-11 Show the grade band:** The band, the bench rule and the iFixit value appear together. The band mapping is documented.
- **FR-12 Show provisional grades:** A provisional score carries the word "Provisional" and a hollow marker, and links to iFixit's explanation of provisional scores.

## 8. Data and editorial requirements

Each record has a stable identifier, brand, full model name, variant and market. Every factual field carries its own source link and last-checked date, because a battery listing can change independently of a published grade. Records are validated at build time, and the build fails when a source or date is missing.

### 8.1 Launch records
- Apple iPhone 15 (variant: standard, not Plus, Pro or Pro Max). All values checked 9 December 2026.
- Samsung Galaxy S23 Ultra (variant: Ultra). All values checked 9 December 2026.

### 8.2 Battery listing statuses
- **Listed by manufacturer:** A compatible battery has a verified manufacturer or authorized-store page for the US. Name the store when it is an authorized partner.
- **No listing found:** A reviewer checked the official parts channel and found no compatible listing. Show the market and date.
- **Not yet verified:** Research is incomplete, the source was not reachable, or compatibility is unclear. A listing could still exist.

A listing confirms that a product page exists, not that stock is available. The interface says "View battery listing" and never "Available now".

### 8.3 Tool glossary
- **Common:** general-purpose tools sold in standard precision kits across brands, such as Phillips drivers, spudgers, opening picks, tweezers, suction handles and heat sources.
- **Specialized:** tools built for one manufacturer's fasteners that standard Phillips, flat and Torx sets leave out, such as a P2 pentalobe or a tri-point Y000.

The label always sits beside the exact tool name. It says nothing about price or how hard a tool is to buy, and a buyer may already own it. Heat tools and consumables are listed without a label.

### 8.4 Publishing workflow
A verification script run on the owner's machine fetches each iFixit device page and guide, records score, rubric version, provisional flag, guide ID and printed tool list, and writes a draft with a diff against the stored record. It never overwrites an approved field. A link checker flags dead or changed sources. The owner approves every record before publishing. For the two launch records, approval was given by delegation on 9 December 2026.

Guide text is not copied, because iFixit content is licensed CC BY-NC-SA. The site records tool names as facts and links to the guide.

## 9. Success measures

The primary measure is whether a buyer can make and explain an informed comparison. A click on a guide shows interest, not understanding.

- **Understanding:** Show participants the default pair and ask them to name one battery-repair difference in their own words.
- **Grade versus battery:** Ask whether the higher overall grade means easier battery replacement. The correct reading is that the two measure different things.
- **Decision usefulness:** Ask which phone they would choose and which displayed fact influenced them. Either choice can be valid.
- **Evidence discovery:** Ask participants to find an exact tool name and open the source that supports it.
- **Handling uncertainty:** Check that participants understand "Not yet verified" does not mean "no listing exists".
- **Catalog quality:** Audit both records for model compatibility, source accuracy, complete tool lists and working links.

The test script lives in the repository as a usability-test document and is run with three to five buyers.

## 10. Release checklist

- Re-run the verification script and review every diff, especially the Galaxy S23 Ultra score and its tool flags.
- Open Apple's and Samsung's US parts pages and set each battery status from what is found.
- Test the comparison with a missing grade, an unverified battery listing and an incomplete tool list, using fixtures that are labelled fictional and excluded from the shipped bundle.
- Check selectors, rows and source links on mobile and with the keyboard.
- Confirm shared links restore the intended comparison.
- Run the buyer test and correct any wording that makes people read the overall grade as battery difficulty.
- **Deferred:** the original checklist asked for a same-grade pair with a documented battery-repair difference. A two-phone catalog cannot meet this, so it is deferred until more records exist.

**Definition of done.** A buyer can select two exact phone models, understand what their grades measure, identify a meaningful battery-repair difference when the evidence supports one, and verify it through the linked source.

## 11. Scroll story and visual design

### 11.1 Purpose
A short scroll story before the comparison shows why battery repair matters: a damaged phone is opened, its battery shown, and the phone brought back. It supports the product and never replaces the comparison.

### 11.2 Story beats (about five screens)
1. **Hero.** A phone with shattered glass. Headline: "Two phones, same budget. Compare what it takes to replace the battery." Support line: an overall repairability grade leaves out the tools, the guide and whether the maker lists a part.
2. **Opening.** The back glass lifts and the phone separates into screen, battery and screws. Copy states that both guides begin by heating the back glass and prying it open.
3. **Tools.** Labelled tools built from the data: the drivers each guide names.
4. **Repair.** The glass heals as the user scrolls. Copy notes that glass can be replaced on its own, while battery wear comes with every rechargeable phone. Simplified iPhone 15 and Galaxy S23 Ultra silhouettes appear with text labels.
5. **Hand-off.** A working anchor leads to the comparison tool.

### 11.3 Fixed requirements
- Scroll scrubs the animation in both directions.
- Content below the story never moves because of the canvas.
- Reduced-motion users see one static image per beat.
- Devices without WebGL or with low power get a static fallback, and the comparison tool works without WebGL.
- Keyboard users can skip the story.
- Phones are simplified procedural models with no logos and no stated dimensions.

### 11.4 Performance budget
First meaningful render under 2.5 seconds on a mid-range phone, no layout shift, 60 frames per second on desktop. The canvas loads lazily behind a real progress bar.

### 11.5 Glass effect
Cracks come from a mask texture that dissolves as scroll progress rises, with subtle specular highlights and refraction. There are no particle effects.

### 11.6 Visual identity
- **Mood:** a repair bench at night. Quiet, precise, tactile.
- **Palette:** charcoal, graphite, mid grey, bone-white text and one oxidized-brass accent. No neon, purple on black, rainbow accents or glow.
- **Type:** Fraunces for headlines, IBM Plex Sans for interface text, IBM Plex Mono for tool names only. Fonts are self-hosted.
- **Layout:** strong hierarchy and generous spacing. No bento grids, repeated three-card rows, glass-morphism, dotted grids, sparkles or heavy shadows.
- **Copy:** short, specific and factual, without superlatives, repeated em dashes or "not X, but Y" constructions.

### 11.7 Pages
Home (story and tool), About and sources (method, iFixit rubric link, band mapping, glossary, attribution, a note that the site is not affiliated with iFixit, Apple or Samsung), and a custom 404.

### 11.8 Acceptance criteria
The story renders without layout shift, works at 360 pixels wide, can be skipped by keyboard, and its hand-off anchor reaches the comparison.

## 12. Access, hosting and traffic

- **Visibility switch.** The site is private by default and can be switched to public.
- **Owner-only access.** In private mode every page, preview, API and file requires sign-in before content is served. One account is allowed, matched on the identity provider's stable subject ID, held as a server-side secret. If that value is missing, everyone is denied. Registration is disabled, ownership is never granted on first login, and multi-factor authentication is required through the provider.
- **Caching.** Only hashed public assets are cached. Private responses use no-store.
- **Rate limits.** Applied at the edge, strictest on sign-in. Limits return 429 and overload returns 503, both with a retry time and a plain "Please try again shortly" page.
- **Capacity.** Load tests run locally or on staging only and are labelled as not verified production capacity. Nothing paid is enabled without the owner's approval.

## 13. Deviations and open items

| Item | Status |
| --- | --- |
| Catalog is two phones, not fifteen to twenty | Owner decision |
| Same-grade pair release item | Deferred |
| Grade shown as a band with the iFixit number beneath | Owner decision |
| Galaxy S23 Ultra score of 4/10 | Read from iFixit's scores page and teardown article, to be confirmed on the device page |
| iPhone 15 and Galaxy S23 Ultra battery listings | Not yet verified, pending Apple's and Samsung's US pages |
| Owner subject ID for access control | Set by the owner after deployment |
| Buyer test with three to five people | Not yet run |
