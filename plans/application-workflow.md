# Application Workflow Reference

## Purpose

This document describes the intended maintenance-planning workflow and is a product reference for future application development. It reflects the provided SAP exports and routine workbook together with the planned schema; it is not a claim that these screens or behaviors are already implemented.

## Data sources and responsibilities

### Routine reference workbook — initial/setup import

`Plan Maintenance Routine-all.xlsx` is imported as reference data, normally once and refreshed when the routine list changes.

- Match rows by `FunLoc` (functional location).
- Use `Area` to categorize work into plan sections, for example Utility, SPS Line, HOD, CUP Line, and Facility.
- Use `Duration` as a standard duration after confirming its unit. If it is decimal hours, convert to integer minutes when storing.
- Validate duplicate/missing functional locations and report SAP locations that have no routine match. Do not silently discard unmatched rows.
- Treat this as reference data, not as the weekly list of work to perform.

### Weekly SAP file — plan work-order import

`test.xlsx` is the weekly selection of work orders, typically prepared/imported the day before Sunday planning. `example-sap-data.xlsx` is a larger sample of the same SAP-style source.

- The uploaded weekly file determines which work orders are candidates for that week's plan.
- Use SAP `Order` as the external work-order identity; import description, order type, functional location, and relevant source details.
- Match each row's functional location against the routine reference to suggest a section/category and standard duration.
- Keep SAP `Basic start`/`Basic fin.` as source information unless product rules explicitly promote them into the application's schedule. They do not determine the plan's week or dates.
- Treat SAP statuses, priorities, costs, and message numbers as source attributes requiring explicit mapping or separate retention; do not map them implicitly to plan or approval status.

### Manually added work — plan-specific additional items

- A planner can add work directly to a draft plan without importing it from the weekly SAP file. Examples include urgent/corrective tasks, small jobs, or work not yet represented by an SAP order.
- Mark these rows with `PLAN_ITEM.isAdditional = true`; imported SAP items use `false`. Do not create a placeholder `WORK_ORDER` or fabricate an SAP order number for manual work.
- Capture the information needed to plan the task, at minimum a title/description, and allow functional location, duration, manpower, notes, and section to be entered when known. Use `PLAN_ITEM` plan-specific fields for this data.
- The `PLAN_ITEM.workOrderId` relation must be optional for additional work. This matches the planned ERD's optional `WORK_ORDER` relationship. Confirm the generated Prisma relation and database nullability preserve this.
- Additional work can be categorized into an existing area-based section or a planner-created section. If its location or category is unknown, keep it explicitly uncategorized for review rather than assigning a guessed area.
- Manual items participate in the same ordering, employee assignment, schedule-slot, review, execution, and history workflows as imported items.
- Validate required fields and duplicate intent, but do not apply SAP order-number or import-row requirements to manual items. If a manual task later receives an SAP order, define an explicit link/convert flow that attaches the work order without losing plan-specific edits or creating duplicate plan items.

## Weekly planning workflow

1. **Create a plan**
   - An authorized user creates a maintenance plan and manually enters title, week number, year, start date, and end date.
   - Validate that week/year and date range are consistent according to the chosen calendar convention (for example ISO week), and prevent accidental duplicate plans for the same period if required.
   - Start the plan in the agreed draft status.

2. **Import the week's SAP work orders**
   - User selects the target plan and uploads the weekly SAP export.
   - Preview parsed rows, counts, missing required values, duplicate orders, unmatched functional locations, and any values needing review.
   - On confirmation, upsert reusable `WORK_ORDER` records by SAP order number and create/update plan-specific `PLAN_ITEM` records for the selected plan.
   - Make repeated imports idempotent. Show whether each row was added, updated, unchanged, duplicated in the file, or rejected.
   - Do not remove existing plan items merely because they are absent from a re-upload unless the user explicitly confirms a replace/synchronize action.

3. **Add extra work manually (optional)**
   - From the draft plan, the planner selects “Add additional work” and creates a plan item without uploading a SAP row.
   - Require a useful title/description; allow functional location, duration, manpower/unit, notes, and category/section to be entered or left for later review according to validation policy.
   - Set `isAdditional` to true and leave `workOrderId` null. Do not invent SAP order identifiers.
   - Allow multiple additional items and distinguish them clearly from SAP-imported items in the plan UI and reports.
   - If a corresponding SAP order becomes available later, offer an explicit link/convert action with duplicate detection and a preview of fields that will be retained or updated.

4. **Categorize and review items**
   - Group matched items by the routine `Area` and create/reuse the corresponding `PLAN_SECTION` within that plan.
   - Apply standard duration from routine reference as a plan-item estimate; allow authorized users to override it for that plan without changing the reference or master work order.
   - Put unmatched items in an explicit review/uncategorized state or require resolution before finalizing; do not invent a category.
   - Let the planner reorder sections/items and edit plan-specific title, description, location, manpower, and notes.
   - Apply the same review process to manual additional items, while allowing a planner-created category when no routine `Area` applies.

5. **Assign people (manual)**
   - Planner chooses employees for each plan item, sets assignment role and order, and records manpower/unit if needed.
   - Validate employee activity and prevent duplicate employee assignments to the same item unless allowed by the role rules.

6. **Schedule work (manual)**
   - Planner creates one or more schedule slots per plan item with execution date and optional start/end times.
   - Validate slots fall within the plan's date range and that end time follows start time; handle overnight work explicitly if supported.
   - Actual start/end values are recorded later during execution, not inferred from SAP basic dates.

7. **Review and finalize**
   - Planner reviews completeness, unresolved imports, assignment/schedule coverage, and plan totals.
   - Finalization follows the agreed plan status lifecycle. The current schema does not record approvers or an approval history.
   - Restrict edits after finalization according to product policy; provide an explicit revision/reopen action rather than silently changing a finalized plan.

8. **Execute and close**
   - Users record actual execution times and notes against schedule slots and update item/plan lifecycle using finalized status rules.
   - Retain the plan and its snapshots as historical records; later changes to employee or work-order master data must not rewrite what was approved.

## Import validation and error handling

- Preserve SAP identifiers such as order number as strings at the boundary to avoid numeric formatting/precision changes.
- Parse dates according to the workbook's explicit format and reject ambiguous or invalid values with row-level feedback.
- Do not treat cost values as duration. Validate numeric values and report malformed cells rather than silently coercing them.
- Define required columns and tolerate only documented optional columns; include the source filename and import time in an audit trail if the product adds import tracking.
- Validate plan ownership/context before writing. Prefer a preview-and-confirm flow and an atomic import so partial failures do not leave a misleading plan.
- Provide downloadable or visible row-level validation errors and allow correction/retry.

## Schema coverage and future considerations

- `MaintenancePlan`: manually entered weekly period and lifecycle.
- `PlanSection`: area-based categorization and hierarchy/order.
- `WorkOrder`: reusable SAP order reference/details.
- `PlanItem`: membership and plan-specific overrides, estimates, manpower, and ordering.
- Additional work is represented by `PlanItem` with `isAdditional = true` and no linked `WorkOrder`; imported SAP-backed items link to a `WorkOrder`.
- `Employee` / `PlanAssignment`: manually maintained people and item assignments.
- `ScheduleSlot`: manually planned execution times plus actuals/notes.
- SAP message number, cost center, costs, priority, raw status, import batch, and import row provenance are not currently represented. Decide whether to add an import/audit model before relying on them operationally.
- Define enum values, permissions, week-number convention, duration units, duplicate-plan policy, and plan finalization transitions before implementing the related UI and APIs.
