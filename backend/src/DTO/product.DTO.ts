import { Injectable } from "@nestjs/common";
import { IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from "class-validator";

@Injectable()
export class addProductBodyDTO {
    @IsNotEmpty()
    @IsString()
    @MinLength(3)
    @MaxLength(30)
    name: string;

    @IsNotEmpty()
    @IsString()
    image: string;

    @IsNotEmpty()
    @IsString()
    @MinLength(3)
    @MaxLength(30)
    country: string;

    @IsNumber()
    @IsNotEmpty()
    @Min(1)
    @Max(5)
    rate: number;

    @IsNotEmpty()
    @IsString()
    @MinLength(3)
    @MaxLength(30)
    category: string;

    @IsNotEmpty()
    @IsString()
    @MinLength(5)
    @MaxLength(1000)
    boycottReason: string;

    @IsNotEmpty()
    @IsString()
    Boycott: string;
}

@Injectable()
export class updateProductBodyDTO {
    @IsOptional()
    @IsString()
    @MinLength(3)
    @MaxLength(30)
    name: string;

    @IsOptional()
    @IsString()
    image: string;

    @IsOptional()
    @IsString()
    @MinLength(3)
    @MaxLength(30)
    country: string;

    @IsOptional()
    @IsNumber()
    @Min(1)
    @Max(5)
    rate: number;

    @IsOptional()
    @IsString()
    @MinLength(3)
    @MaxLength(30)
    category: string;

    @IsOptional()
    @IsString()
    @MinLength(5)
    @MaxLength(1000)
    boycottReason: string;

    @IsOptional()
    @IsString()
    Boycott: string;
}