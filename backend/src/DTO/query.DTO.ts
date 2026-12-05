import { Type } from "class-transformer";
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";

export class PaginationQueryDTO {
    /** Omit `page` to get everything in one array (what the mobile app does). */
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    size?: number;
}

export class ListProductsQueryDTO extends PaginationQueryDTO {
    /** Search in the product name */
    @IsOptional()
    @IsString()
    @MaxLength(60)
    q?: string;

    @IsOptional()
    @IsString()
    @MaxLength(60)
    category?: string;

    @IsOptional()
    @IsString()
    @MaxLength(60)
    country?: string;

    /** Value of the Boycott column, exactly as stored */
    @IsOptional()
    @IsString()
    @MaxLength(20)
    boycott?: string;

    @IsOptional()
    @IsIn(['newest', 'name', 'rate'])
    sort?: 'newest' | 'name' | 'rate';
}

export class StatsQueryDTO {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(7)
    @Max(90)
    days?: number = 14;
}
