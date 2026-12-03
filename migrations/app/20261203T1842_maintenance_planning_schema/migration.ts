#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0e761eb47dd7f3f6754aebdb295861bc8cbbe8d364745263ec2ae197e632ba82/contract';
import endContract from '../../snapshots/0e761eb47dd7f3f6754aebdb295861bc8cbbe8d364745263ec2ae197e632ba82/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'Employee',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('department', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('employeeNo', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('isActive', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('position', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'MaintenancePlan',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('endDate', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('startDate', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('DRAFT'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('weekNumber', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('year', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'MaintenancePlan_status_check_7d0defe1',
            sql`"status" IN ('DRAFT', 'PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'PlanAssignment',
        columns: [
          col('employeeId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('planItemId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('role', 'text', {
            notNull: true,
            default: lit('EXECUTOR'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('sortOrder', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'PlanAssignment_role_check_0400a941',
            sql`"role" IN ('TEAM_LEADER', 'EXECUTOR', 'SUPPORT', 'OTHER')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'PlanItem',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('customTitle', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('durationMinutes', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('functionalLocation', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('isAdditional', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('manpower', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('manpowerUnit', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('planId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('sectionId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('sortOrder', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('workOrderId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'PlanSection',
        columns: [
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('parentId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('planId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('sortOrder', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'PlanSection_type_check_4422b2b8',
            sql`"type" IN ('AREA', 'LINE', 'TEAM', 'OTHER')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Post',
        columns: [
          col('authorId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('content', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ScheduleSlot',
        columns: [
          col('actualEnd', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('actualStart', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('endTime', 'time', { codecRef: { codecId: 'pg/time-string@1' } }),
          col('executionDate', 'date', {
            notNull: true,
            codecRef: { codecId: 'pg/date-string@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('planItemId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('startTime', 'time', { codecRef: { codecId: 'pg/time-string@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'User',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('username', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'WorkOrder',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('durationMinutes', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('functionalLocation', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('number', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('type', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Employee',
        constraint: 'Employee_employeeNo_key',
        columns: ['employeeNo'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'MaintenancePlan',
        constraint: 'MaintenancePlan_year_weekNumber_key',
        columns: ['year', 'weekNumber'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'PlanAssignment',
        constraint: 'PlanAssignment_planItemId_employeeId_role_key',
        columns: ['planItemId', 'employeeId', 'role'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'PlanItem',
        constraint: 'PlanItem_planId_workOrderId_key',
        columns: ['planId', 'workOrderId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'PlanSection',
        constraint: 'PlanSection_planId_parentId_name_key',
        columns: ['planId', 'parentId', 'name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'User',
        constraint: 'User_email_key',
        columns: ['email'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'WorkOrder',
        constraint: 'WorkOrder_number_key',
        columns: ['number'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MaintenancePlan',
        index: 'MaintenancePlan_status_year_weekNumber_idx_6a56a44b',
        columns: ['status', 'year', 'weekNumber'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlanAssignment',
        index: 'PlanAssignment_employeeId_idx_087dd4a6',
        columns: ['employeeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlanAssignment',
        index: 'PlanAssignment_planItemId_idx_c9fb8d06',
        columns: ['planItemId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlanAssignment',
        index: 'PlanAssignment_planItemId_sortOrder_idx_b8128146',
        columns: ['planItemId', 'sortOrder'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlanItem',
        index: 'PlanItem_planId_idx_5b32079a',
        columns: ['planId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlanItem',
        index: 'PlanItem_planId_sortOrder_idx_d47cc6ce',
        columns: ['planId', 'sortOrder'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlanItem',
        index: 'PlanItem_sectionId_idx_5d1ea56b',
        columns: ['sectionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlanItem',
        index: 'PlanItem_sectionId_sortOrder_idx_6e3943b2',
        columns: ['sectionId', 'sortOrder'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlanItem',
        index: 'PlanItem_workOrderId_idx_136dd311',
        columns: ['workOrderId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlanSection',
        index: 'PlanSection_parentId_idx_6a68f597',
        columns: ['parentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlanSection',
        index: 'PlanSection_parentId_sortOrder_idx_3d693f96',
        columns: ['parentId', 'sortOrder'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlanSection',
        index: 'PlanSection_planId_idx_5b32079a',
        columns: ['planId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlanSection',
        index: 'PlanSection_planId_sortOrder_idx_d47cc6ce',
        columns: ['planId', 'sortOrder'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Post',
        index: 'Post_authorId_idx_e47547ed',
        columns: ['authorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ScheduleSlot',
        index: 'ScheduleSlot_executionDate_idx_49c9f5ea',
        columns: ['executionDate'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ScheduleSlot',
        index: 'ScheduleSlot_planItemId_executionDate_idx_3c23ce83',
        columns: ['planItemId', 'executionDate'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ScheduleSlot',
        index: 'ScheduleSlot_planItemId_idx_c9fb8d06',
        columns: ['planItemId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkOrder',
        index: 'WorkOrder_functionalLocation_idx_09f29875',
        columns: ['functionalLocation'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PlanAssignment',
        foreignKey: {
          name: 'PlanAssignment_employeeId_fkey',
          columns: ['employeeId'],
          references: { schema: 'public', table: 'Employee', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PlanAssignment',
        foreignKey: {
          name: 'PlanAssignment_planItemId_fkey',
          columns: ['planItemId'],
          references: { schema: 'public', table: 'PlanItem', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PlanItem',
        foreignKey: {
          name: 'PlanItem_planId_fkey',
          columns: ['planId'],
          references: { schema: 'public', table: 'MaintenancePlan', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PlanItem',
        foreignKey: {
          name: 'PlanItem_sectionId_fkey',
          columns: ['sectionId'],
          references: { schema: 'public', table: 'PlanSection', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PlanItem',
        foreignKey: {
          name: 'PlanItem_workOrderId_fkey',
          columns: ['workOrderId'],
          references: { schema: 'public', table: 'WorkOrder', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PlanSection',
        foreignKey: {
          name: 'PlanSection_parentId_fkey',
          columns: ['parentId'],
          references: { schema: 'public', table: 'PlanSection', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PlanSection',
        foreignKey: {
          name: 'PlanSection_planId_fkey',
          columns: ['planId'],
          references: { schema: 'public', table: 'MaintenancePlan', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Post',
        foreignKey: {
          name: 'Post_authorId_fkey',
          columns: ['authorId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ScheduleSlot',
        foreignKey: {
          name: 'ScheduleSlot_planItemId_fkey',
          columns: ['planItemId'],
          references: { schema: 'public', table: 'PlanItem', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
