#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0ab325ea535bfd810c7da2f795ecdc5dd574eef2f6a38e3f1571e6c3fb44d585/contract';
import endContract from '../../snapshots/0ab325ea535bfd810c7da2f795ecdc5dd574eef2f6a38e3f1571e6c3fb44d585/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/2df3f10db7bb0c8e4fe0a612d0486e38c96d09f615703ecb2d638fbe599c6b93/contract';
import startContract from '../../snapshots/2df3f10db7bb0c8e4fe0a612d0486e38c96d09f615703ecb2d638fbe599c6b93/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropColumn({ schema: 'public', table: 'PlanItem', column: 'manpower' }),
      this.dropColumn({ schema: 'public', table: 'PlanItem', column: 'manpowerUnit' }),
      this.addColumn({
        schema: 'public',
        table: 'PlanSection',
        column: col('teamLeaderId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'PlanAssignment',
        constraint: 'PlanAssignment_planItemId_role_key',
        columns: ['planItemId', 'role'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlanSection',
        index: 'PlanSection_teamLeaderId_idx_1d5c7be0',
        columns: ['teamLeaderId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PlanSection',
        foreignKey: {
          name: 'PlanSection_teamLeaderId_fkey',
          columns: ['teamLeaderId'],
          references: { schema: 'public', table: 'Employee', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
