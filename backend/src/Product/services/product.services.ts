import {
  BadRequestException,
  Injectable,
  NotFoundException,
  HttpException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Admin, Product } from '../../DB/Schemas';
import {
  addProductBodyDTO,
  updateProductBodyDTO,
  ListProductsQueryDTO,
} from '../../DTO';
import { Op } from 'sequelize';
import { BulkImportBodyDTO } from '../../DTO';
import { runBulkImport } from '../../bulk/bulk.runner';
import {
  DEFAULT_RATE,
  normalizeProductRow,
  productKey,
} from '../../bulk/bulk.util';
import { v2 as cloudinary } from 'cloudinary';
import { promises as fsp } from 'fs';
import * as env from '../../config';

@Injectable()
export class ProductService {
  constructor(
    @InjectModel(Admin)
    private adminModel: typeof Admin,
    @InjectModel(Product)
    private productModel: typeof Product,
  ) {}

  //================================= create product =================================//
  /**
   * * destructuring data from body
   * * destructuring data from headers
   * * check if admin is exist
   * * create object product
   * * create product
   */
  async createProductService(body: addProductBodyDTO, req: any) {
    // * destructuring data from body
    const { name, category, country, rate, image, Boycott, boycottReason } =
      body;
    // * destructuring data from headers
    const { id } = req.authUser;

    // * check if admin is exist
    const admin = await this.adminModel.findByPk(id);
    if (!admin) {
      throw new NotFoundException({ message: 'Admin not found', status: 404 });
    }

    // * create object product
    const productObj = {
      name,
      category,
      country,
      rate,
      image,
      Boycott,
      boycottReason,
      adminId: id,
    };

    // * create product
    const product = await this.productModel.create(productObj);
    if (!product) {
      throw new BadRequestException({
        message: 'Product not created',
        status: 400,
      });
    }

    return product;
  }

  //================================= update product =================================//
  /**
   * * destructuring data from params
   * * destructuring data from body
   * * destructuring data from headers
   * * check if admin is exist
   * * check if product is exist
   * * if want to update name
   * * if want to update category
   * * if want to update country
   * * if want to update rate
   * * if want to update image
   * * if want to update Boycott
   * * if want to update resonOfBoycott
   * * save changes
   */
  async updateProductService(req: any, body: updateProductBodyDTO) {
    // * destructuring data from params
    const { productId } = req.params;
    // * destructuring data from body
    const { name, category, country, rate, image, Boycott, boycottReason } =
      body;
    // * destructuring data from headers
    const { id } = req.authUser;

    // * check if admin is exist
    const admin = await this.adminModel.findByPk(id);
    if (!admin) {
      throw new NotFoundException({ message: 'Admin not found', status: 404 });
    }

    // * check if product is exist
    const product = await this.productModel.findByPk(productId);
    if (!product) {
      throw new NotFoundException({
        message: 'Product not found',
        status: 404,
      });
    }

    // * if want to update name
    if (name) {
      product.name = name;
    }

    // * if want to update category
    if (category) {
      product.category = category;
    }

    // * if want to update country
    if (country) {
      product.country = country;
    }

    // * if want to update rate
    if (rate !== undefined) {
      product.rate = rate;
    }

    // * if want to update image
    if (image) {
      product.image = image;
    }

    // * if want to update Boycott
    if (Boycott) {
      product.Boycott = Boycott;
    }

    // * if want to update resonOfBoycott
    if (boycottReason) {
      product.boycottReason = boycottReason;
    }

    // * save changes
    await product.save();

    return product;
  }

  //======================================== get product By Id ===================================//
  /**
   * * destructuring data from params
   * * check if product is exist
   */
  async getProductByIdServices(params: any) {
    // * destructuring data from params
    const { productId } = params;

    // * check if product is exist
    const product = await this.productModel.findByPk(productId, {
      attributes: { exclude: ['adminId', 'createdAt', 'updatedAt'] },
    });
    if (!product) {
      throw new NotFoundException({
        message: 'Product not found',
        status: 404,
      });
    }

    return product;
  }

  //====================================== delete product ===================================//
  /**
   * * destructuring data from params
   * * destructuring data from headers
   * * check if product is exist and delete it
   */
  async deleteProductServices(params: any) {
    // * destructuring data from params
    const { productId } = params;
    // * check if product is exist and delete it
    const product = await this.productModel.destroy({
      where: { id: productId },
    });
    if (!product) {
      throw new BadRequestException({
        message: 'Product not found',
        status: 400,
      });
    }

    return product;
  }

  //====================================== get all products ===================================//
  /**
   * Without `page` it returns every matching product in one array (the mobile app relies on that).
   * With `page` (and optional `size`) it returns that page plus { total, page, pages }.
   */
  async getAllProductServices(query: ListProductsQueryDTO = {}) {
    const { q, category, country, boycott, sort, page, size = 20 } = query;

    const where: any = {};
    if (q) where.name = { [Op.like]: `%${q.replace(/[\\%_]/g, '\\$&')}%` };
    if (category) where.category = category;
    if (country) where.country = country;
    if (boycott) where.Boycott = boycott;

    const order: any =
      sort === 'name'
        ? [['name', 'ASC']]
        : sort === 'rate'
          ? [
              ['rate', 'DESC'],
              ['id', 'ASC'],
            ]
          : [['id', 'DESC']];
    const attributes = { exclude: ['adminId', 'createdAt', 'updatedAt'] };

    if (!page) {
      const products = await this.productModel.findAll({
        where,
        order,
        attributes,
      });
      return { products };
    }
    const { rows, count } = await this.productModel.findAndCountAll({
      where,
      order,
      attributes,
      limit: size,
      offset: (page - 1) * size,
    });
    return {
      products: rows,
      meta: { total: count, page, pages: Math.max(1, Math.ceil(count / size)) },
    };
  }

  //====================================== bulk import ===================================//
  /**
   * Imports many products from a spreadsheet the dashboard already parsed.
   * A product is "the same" when its name matches (case does not matter).
   */
  async bulkImportService(body: BulkImportBodyDTO, adminId: number) {
    return runBulkImport({
      model: this.productModel,
      rows: body.rows,
      mode: body.mode ?? 'skip',
      dryRun: body.dryRun ?? false,
      adminId,
      normalize: normalizeProductRow,
      keyOf: productKey,
      findExisting: async (keys) => {
        const found = await this.productModel.findAll({
          where: { name: { [Op.in]: keys } },
          attributes: ['id', 'name'],
          raw: true,
        });
        return new Map(
          found.map((p: any) => [String(p.name).toLowerCase(), p.id as number]),
        );
      },
      forCreate: (v) => ({
        name: v.name,
        category: v.category,
        country: v.country,
        Boycott: v.Boycott,
        boycottReason: v.boycottReason ?? null,
        rate: v.rate ?? DEFAULT_RATE,
        image: v.image ?? '',
      }),
      // only the columns that are filled in the file change, so an empty cell never erases a saved image or reason
      forUpdate: (v) => ({
        category: v.category,
        country: v.country,
        Boycott: v.Boycott,
        ...(v.boycottReason !== undefined && {
          boycottReason: v.boycottReason,
        }),
        ...(v.rate !== undefined && { rate: v.rate }),
        ...(v.image !== undefined && { image: v.image }),
      }),
    });
  }

  //====================================== categories ===================================//
  async getCategoriesServices() {
    const rows = await this.productModel.findAll({
      attributes: ['category'],
      group: ['category'],
      order: [['category', 'ASC']],
      raw: true,
    });
    return rows.map((r: any) => r.category);
  }

  //====================================== upload image ===================================//
  async uploadImageServices(file: any) {
    if (!file)
      throw new BadRequestException({
        message: 'image is required',
        status: 400,
      });
    try {
      if (!env.CLOUDINARY_CONFIGURED) {
        throw new HttpException(
          {
            message:
              'Image storage is not configured (set CLOUD_NAME, API_KEY, API_SECRET)',
            status: 503,
          },
          503,
        );
      }
      cloudinary.config({
        cloud_name: env.CLOUD_NAME,
        api_key: env.API_KEY,
        api_secret: env.API_SECRET,
      });
      const { secure_url } = await cloudinary.uploader.upload(file.path, {
        folder: `${env.MAIN_FOLDER}/products`,
      });
      return { url: secure_url };
    } finally {
      await fsp.unlink(file.path).catch(() => undefined); // multer left a temp file behind
    }
  }
}
