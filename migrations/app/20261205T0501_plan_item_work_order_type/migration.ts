#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/2e15dde1cbf89883936228d2ae49cd258c874aa6bad253f79e228b5cb864d395/contract';
import endContract from '../../snapshots/2e15dde1cbf89883936228d2ae49cd258c874aa6bad253f79e228b5cb864d395/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/f6148456c1687a5e9a54e060ea70d359d2af6613c389ccb2d58d183fc97a1ccf/contract';
import startContract from '../../snapshots/f6148456c1687a5e9a54e060ea70d359d2af6613c389ccb2d58d183fc97a1ccf/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'PlanItem',
        column: col('workOrderType', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
