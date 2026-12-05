# Plan: Implement the Planned Schema in Prisma

## Goal

Implement the entities and relationships in [`planned-schema.mmd`](./planned-schema.mmd) as a Prisma schema that can support weekly maintenance planning, importing SAP work orders, assigning employees, and scheduling work.

## Scope and assumptions

- Treat the Mermaid ER diagram as the target domain model; confirm any enum values and database-specific choices before implementation.
- A `WORK_ORDER` is a reusable SAP work-order record identified by its SAP order number. A `PLAN_ITEM` represents that order's inclusion in one maintenance plan and holds plan-specific overrides and organization.
- Plan week, year, start date, and end date are entered by the user when creating a plan. Do not infer the plan period from SAP basic dates.
- The routine workbook is reference data matched by functional location; it supplies section/category and standard duration where available.
- Employee assignments and schedule slots are entered manually in the application.
- The weekly SAP import should be safe to repeat and should not create duplicate work orders or duplicate plan items.

## Implementation steps

1. **Inspect the installed Prisma setup**
   - Check the installed Prisma version, `prisma.config.ts`, current database/provider configuration, environment variables, and existing migration/client-generation conventions.
   - Read version-matched Prisma documentation and repository guidance before changing schema or configuration.
   - Check repository status and preserve unrelated local work.

2. **Finalize schema decisions**
   - Define the allowed values for plan status, section type, and assignment role.
   - Decide ID representation, timestamp behavior, deletion behavior for relations, and whether text fields are nullable.
   - Add uniqueness rules for employee number and SAP work-order number. Ensure plan items cannot repeat the same work order within one plan unless product requirements explicitly allow it.
   - Decide how section hierarchy and sort ordering are constrained.
   - Confirm whether duration is stored as integer minutes and convert routine-workbook decimal hours at the import boundary.

3. **Create Prisma models**
   - Implement `Employee`, `MaintenancePlan`, `PlanSection`, `WorkOrder`, `PlanItem`, `PlanAssignment`, and `ScheduleSlot` with the fields and relations in the planned diagram.
   - Add indexes and unique constraints for expected lookups (plan period/status, section ordering, plan-item ordering, employee/order references, and schedule dates) where justified.
   - Preserve plan-item snapshot fields so later changes to master work-order data do not unexpectedly rewrite historical plans.

4. **Configure and generate**
   - Update only the Prisma configuration required by the installed version and project database setup.
   - Create/apply a migration using the project's established workflow and generate the client/contracts as appropriate.
   - Do not put credentials in schema or committed files.

5. **Validate**
   - Run Prisma schema validation and client generation.
   - Verify migration consistency against a development database or the repository's documented validation path.
   - Run relevant type checks, lint, and tests; add tests for model constraints and relation behavior if test infrastructure exists.
   - Review generated and changed files for accidental secrets or unrelated modifications.

## Acceptance criteria

- All seven planned entities and their intended relationships are represented in Prisma.
- Plan period fields can be supplied manually and are not coupled to imported SAP dates.
- Re-importing an SAP order into the same plan can be made idempotent using declared unique keys.
- Routine duration and SAP date/status fields are not silently mapped to incompatible schema fields.
- Schema validation, client generation, and applicable project checks pass, with any environment-dependent migration limitation documented.

## Open decisions to resolve before migration

- Exact enum values and initial plan lifecycle.
- Whether every plan section must be unique by name/type within its parent.
- Whether actual schedule timestamps need timezone-aware storage and how date/time parts combine.
- Whether SAP message number, priority, cost center, costs, and source status should be retained in a later import/audit model; they are not in the current ER diagram.
