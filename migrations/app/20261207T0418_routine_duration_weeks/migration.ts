#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/283023b401d65484ee48ad13cc55fc045225d8ab721fc76432caa63b2c1ce84f/contract';
import endContract from '../../snapshots/283023b401d65484ee48ad13cc55fc045225d8ab721fc76432caa63b2c1ce84f/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/2e15dde1cbf89883936228d2ae49cd258c874aa6bad253f79e228b5cb864d395/contract';
import startContract from '../../snapshots/2e15dde1cbf89883936228d2ae49cd258c874aa6bad253f79e228b5cb864d395/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropConstraint({
        schema: 'public',
        table: 'RoutineMaster',
        constraint: 'RoutineMaster_functionalLocation_key',
      }),
      this.addRequiredColumnToEmptyTable({
        schema: 'public',
        table: 'RoutineMaster',
        column: 'durationWeeks',
        type: 'int4',
      }),
      this.addUnique({
        schema: 'public',
        table: 'RoutineMaster',
        constraint: 'RoutineMaster_durationWeeks_functionalLocation_key',
        columns: ['durationWeeks', 'functionalLocation'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
