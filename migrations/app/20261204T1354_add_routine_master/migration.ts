#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/0e761eb47dd7f3f6754aebdb295861bc8cbbe8d364745263ec2ae197e632ba82/contract';
import startContract from '../../snapshots/0e761eb47dd7f3f6754aebdb295861bc8cbbe8d364745263ec2ae197e632ba82/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/2df3f10db7bb0c8e4fe0a612d0486e38c96d09f615703ecb2d638fbe599c6b93/contract';
import endContract from '../../snapshots/2df3f10db7bb0c8e4fe0a612d0486e38c96d09f615703ecb2d638fbe599c6b93/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'RoutineMaster',
        columns: [
          col('area', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('durationHours', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('durationMinutes', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('functionalLocation', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'RoutineMaster',
        constraint: 'RoutineMaster_functionalLocation_key',
        columns: ['functionalLocation'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RoutineMaster',
        index: 'RoutineMaster_area_idx_07b38026',
        columns: ['area'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
