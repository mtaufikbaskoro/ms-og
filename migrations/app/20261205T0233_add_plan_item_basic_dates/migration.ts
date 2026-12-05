#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/0ab325ea535bfd810c7da2f795ecdc5dd574eef2f6a38e3f1571e6c3fb44d585/contract';
import startContract from '../../snapshots/0ab325ea535bfd810c7da2f795ecdc5dd574eef2f6a38e3f1571e6c3fb44d585/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/f6148456c1687a5e9a54e060ea70d359d2af6613c389ccb2d58d183fc97a1ccf/contract';
import endContract from '../../snapshots/f6148456c1687a5e9a54e060ea70d359d2af6613c389ccb2d58d183fc97a1ccf/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'PlanItem',
        column: col('basicFinish', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'PlanItem',
        column: col('basicStart', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
