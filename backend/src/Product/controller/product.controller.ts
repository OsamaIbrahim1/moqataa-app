import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request, Response } from 'express';
import { ProductService } from '../services';
import {
  addProductBodyDTO,
  updateProductBodyDTO,
  ListProductsQueryDTO,
  BulkImportBodyDTO,
} from '../../DTO';
import { AuthGuard, RolesGuard, multerImages } from '../../Guards';
import { Role, Roles } from '../../utils';

@ApiTags('Product')
@Controller('product')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  //================================= create product =================================//
  @Post('createProduct')
  @ApiSecurity('accesstoken')
  @UseGuards(RolesGuard)
  @UseGuards(AuthGuard)
  @Roles(Role.ADMIN)
  async createProductController(
    @Body() body: addProductBodyDTO,
    @Res() res: Response,
    @Req() req: Request,
  ) {
    const response = await this.productService.createProductService(body, req);

    res
      .status(200)
      .json({ message: 'Product created successfully', data: response });
  }

  //================================= bulk import =================================//
  @Post('bulk')
  @ApiSecurity('accesstoken')
  @UseGuards(RolesGuard)
  @UseGuards(AuthGuard)
  @Roles(Role.ADMIN)
  async bulkImportController(
    @Body() body: BulkImportBodyDTO,
    @Res() res: Response,
    @Req() req: Request,
  ) {
    const response = await this.productService.bulkImportService(
      body,
      (req as any).authUser.id,
    );

    res.status(200).json({ message: 'Import finished', data: response });
  }

  //================================= update product =================================//
  @Put('updateProduct/:productId')
  @ApiSecurity('accesstoken')
  @UseGuards(RolesGuard)
  @UseGuards(AuthGuard)
  @Roles(Role.ADMIN)
  async updateProductController(
    @Body() body: updateProductBodyDTO,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const response = await this.productService.updateProductService(req, body);

    res
      .status(200)
      .json({ message: 'Product updated successfully', data: response });
  }

  //================================== get product By Id =======================================//
  @Get('getProductById/:productId')
  // @UseGuards(RolesGuard)
  // @UseGuards(AuthGuard)
  // @Roles(Role.ADMIN, Role.USER)
  async getProductByIdController(
    @Param() param: { productId: string },
    @Res() res: Response,
  ) {
    const response = await this.productService.getProductByIdServices(param);

    res
      .status(200)
      .json({ message: 'Product retrieved successfully', data: response });
  }

  //================================= delete product =================================//
  @Delete('deleteProduct/:productId')
  @ApiSecurity('accesstoken')
  @UseGuards(RolesGuard)
  @UseGuards(AuthGuard)
  @Roles(Role.ADMIN)
  async deleteProductController(
    @Param() param: { productId: string },
    @Res() res: Response,
  ) {
    const response = await this.productService.deleteProductServices(param);

    res
      .status(200)
      .json({ message: 'Product deleted successfully', data: response });
  }

  //================================= get all product =================================//
  @Get('getAllProduct')
  async getAllProductController(
    @Query() query: ListProductsQueryDTO,
    @Res() res: Response,
  ) {
    const { products, meta } =
      await this.productService.getAllProductServices(query);

    res.status(200).json({
      message: 'All product retrieved successfully',
      data: products,
      ...(meta && { meta }),
    });
  }

  //================================= categories =================================//
  @Get('categories')
  async categoriesController(@Res() res: Response) {
    const response = await this.productService.getCategoriesServices();

    res
      .status(200)
      .json({ message: 'Categories retrieved successfully', data: response });
  }

  //================================= upload image =================================//
  @Post('uploadImage')
  @ApiSecurity('accesstoken')
  @UseGuards(RolesGuard)
  @UseGuards(AuthGuard)
  @Roles(Role.ADMIN)
  @UseInterceptors(
    FileInterceptor('image', {
      ...multerImages,
      limits: { fileSize: 2 * 1024 * 1024 },
    }),
  )
  async uploadImageController(
    @UploadedFile() file: Express.Multer.File,
    @Res() res: Response,
  ) {
    const response = await this.productService.uploadImageServices(file);

    res
      .status(200)
      .json({ message: 'Image uploaded successfully', data: response });
  }
}
