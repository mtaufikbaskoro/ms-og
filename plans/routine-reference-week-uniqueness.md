# Plan: Routine Reference Uniqueness by Week and Functional Location

## Goal

Allow the same functional location (FunLoc) to have multiple routine-reference records with different total week durations, while preventing more than one record for the same `(totalWeeks, FunLoc)` pair. Here, weeks means **how long the work takes in total**, not a calendar week number or a week-of-year.

## Current behavior

- `RoutineMaster.functionalLocation` is currently unique in `src/prisma/contract.prisma`.
- The routine editor and workbook parser currently accept Area, FunLoc, and Duration only (`components/shared/routine-master-page.tsx`).
- Workbook validation rejects duplicate FunLoc values within an uploaded file.
- `importRoutines` upserts by FunLoc (`app/dashboard/master-data/actions.ts`), so later rows overwrite the existing record for that location.
- SAP work-order import builds a single routine lookup keyed only by normalized FunLoc (`app/dashboard/sap-import/actions.ts`). It has no week-based selection behavior.

## Proposed data model

- Add a required integer field to `RoutineMaster` representing total duration in weeks (proposed name: `durationWeeks`; confirm naming before implementation).
- Remove uniqueness from `functionalLocation`; retain a regular index for lookup if useful.
- Add a composite unique constraint on `(durationWeeks, functionalLocation)` so the pair is unique, while a FunLoc may recur with a different total duration.
- Keep existing fields (`area`, duration, timestamps) unchanged unless implementation discovery shows a compatibility requirement.
- Confirm whether zero is valid (likely duration must be a positive whole number) and whether fractional weeks are needed. Do not apply calendar-week limits such as 1–53.

## Required application changes

1. **Routine maintenance UI and types**
   - Add the total-duration-in-weeks field to routine record types, list/search/display, create/edit form, and validation.
   - Label it clearly as total duration (weeks), not the week in which work is scheduled. Show that identity is duration + FunLoc and allow the same FunLoc with different durations.
   - Update workbook parsing to require/read a duration-in-weeks column (final header name to be agreed) and validate it as a positive duration.
    - Change within-file duplicate detection from FunLoc to the composite key. Report repeated `(durationWeeks, FunLoc)` keys with row-level feedback.
   - Provide a downloadable Excel template for the area/routine reference import, with headers and examples matching the parser.

2. **Routine save and workbook import**
   - Validate total weeks according to the agreed numeric precision and minimum.
   - Update `saveRoutine` and `importRoutines` to find/update records by `(durationWeeks, FunLoc)`, not FunLoc alone.
   - Ensure duplicate rows for one composite key are reported or deterministically rejected; do not silently let row order decide which data wins.
   - Update import summaries and confirmation copy to describe week-scoped updates.

3. **SAP routine matching**
- During SAP import, parse the integer immediately before the `WK` marker in the imported Excel row's description (for example, `4WK` means a total duration of 4 weeks).
- Use that parsed integer together with the row's FunLoc to select the routine reference by `(durationWeeks, FunLoc)`. Do not select an arbitrary duration variant by FunLoc alone.
- Define and validate the accepted description syntax: the number must be a positive whole number immediately before `WK`; specify case/spacing behavior (recommended: case-insensitive and allow whitespace between the number and `WK`).
- If no valid number is found, or the matching `(durationWeeks, FunLoc)` routine does not exist, define explicit import behavior (recommended: retain row-level validation feedback and do not silently use another duration variant).
- Keep the parsed total week duration distinct from routine execution duration in minutes; document which field drives any estimate shown on the plan.

4. **Migration and generated artifacts**
   - Create a migration adding the required week column and replacing the old unique constraint with the composite unique constraint.
- Before applying a non-null constraint, backfill existing routine rows with an explicitly agreed total duration in weeks (or use a reviewed data migration). Do not guess the duration for existing records.
   - Inspect the installed Prisma workflow and generated contract conventions; regenerate applicable artifacts and snapshots using the project workflow.
   - Confirm migration behavior against existing data, especially duplicate FunLoc records and any duplicate target composite keys.

5. **Tests and validation**
- Test same FunLoc with different total week durations is accepted.
- Test duplicate `(durationWeeks, FunLoc)` is rejected/updated according to the selected import behavior.
- Test workbook parsing, invalid duration values, duplicate composite keys, and import summary counts.
- Test SAP matching follows the approved selection rule for multiple durations, with missing/ambiguous-match behavior covered.
   - Run schema validation, migration checks, typecheck, lint, and relevant tests.

## Data migration and rollout considerations

- The new total-duration field is required for the new key, but current rows contain no such value. A product/data owner must provide the correct durations for existing records.
- Review the routine workbook format: current parser expects `Area`, `FunLoc`, and `Duration`; it does not currently carry total duration in weeks. Confirm whether this is a new column or a separately provided value.
- Existing duration is currently stored in minutes. Clarify whether total weeks supplements that duration or replaces it; avoid confusing routine execution duration (minutes) with elapsed/planning duration (weeks).

## Proposed Excel import template

Provide a workbook with a first worksheet named `Routine Reference` and these exact headers in row 1:

| Area | FunLoc | Duration | DurationWeeks |
| --- | --- | ---: | ---: |
| Utility | FL-1001 | 1.5 | 4 |
| SPS Line | FL-2002 | 0.75 | 2 |

- `Area`: required text used to categorize the work.
- `FunLoc`: required functional-location text; preserve leading zeroes and punctuation.
- `Duration`: required positive decimal hours, converted to integer minutes as today.
- `DurationWeeks`: required positive whole number used only to select the matching routine variant during SAP import. It does not replace `Duration`.
- A `(DurationWeeks, FunLoc)` pair may appear only once. The same FunLoc may appear on multiple rows when `DurationWeeks` differs.
- The SAP description must contain the corresponding integer immediately before `WK` (for example, `4WK` selects the row with `DurationWeeks = 4`).
- Use one header row followed by data rows; do not merge cells or insert title rows above the headers.

Keep the weeks-column header consistent between the downloadable template and importer; `DurationWeeks` is the proposed header.

## Decisions to confirm before implementation

1. What field name/label should be used for total duration in weeks?
2. Is the value a positive integer, or may it be fractional?
3. Does the workbook gain a total-duration-weeks column, or is that value supplied separately?
4. How should current routine rows be assigned/backfilled?
5. Should importing an existing composite key update its Area/duration, or reject the duplicate and require explicit correction?
6. Confirm parsing details for the SAP description marker (`WK`): case sensitivity, whitespace, multiple markers, and missing/invalid values.

## Acceptance criteria

- FunLoc is no longer globally unique in the database or application import flow.
- At most one routine record exists per total duration in weeks and FunLoc.
- Re-importing the same `(durationWeeks, FunLoc)` follows an explicit, tested update-or-reject policy.
- Different total-duration values for the same FunLoc remain separate records.
- SAP import extracts a positive integer before `WK` from the description and selects the matching `(durationWeeks, FunLoc)` variant; that value selects which routine duration-in-minutes record applies and is not itself used as work duration. Missing/invalid or unmatched values are handled explicitly.
- Existing data is migrated through an explicitly approved duration mapping, with no silent assignment.
