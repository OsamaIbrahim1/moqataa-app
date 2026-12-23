import { Injectable } from '@nestjs/common';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
} from 'class-validator';
import { MAX_BULK_ROWS } from '../bulk/bulk.util';

@Injectable()
export class BulkImportBodyDTO {
  /** One object per spreadsheet row. Each row is validated by the service, not here. */
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_BULK_ROWS)
  @IsObject({ each: true })
  rows: Record<string, unknown>[];

  /** skip: leave rows that already exist alone (default). update: change them to match the file. */
  @IsOptional()
  @IsIn(['skip', 'update'])
  mode?: 'skip' | 'update';

  /** true: check the file and report what would happen without writing anything. */
  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;
}
