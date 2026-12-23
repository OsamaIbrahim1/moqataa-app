import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { CountryCode } from '../../DB/Schemas';
import { BulkImportBodyDTO } from '../../DTO';
import { runBulkImport } from '../../bulk/bulk.runner';
import { countryKey, normalizeCountryRow } from '../../bulk/bulk.util';

@Injectable()
export class CountryCodeServices {
  constructor(
    @InjectModel(CountryCode)
    private countryCode: typeof CountryCode,
  ) {}

  //================================= create countryCode =================================//
  /**
   * * destructuring data from body
   * * destructuring data from headers
   * * create object countryCode
   * * create countryCode
   */
  async createCountryCodeService(req: any, body: any) {
    // * destructuring data from body
    const { name, firstCode, lastCode } = body;
    // * destructuring data from headers
    const { id } = req.authUser;
    // * create object countryCode
    const countryCodeObj = {
      name,
      firstCode,
      lastCode,
      adminId: id,
    };

    // * create countryCode
    const countryCode = await this.countryCode.create(countryCodeObj);
    if (!countryCode) {
      throw new BadRequestException({
        message: 'country code not created',
        status: 400,
      });
    }

    return countryCode;
  }

  //================================= update countryCode =================================//
  /**
   * * destructuring data from body
   * * destructuring data from headers
   * * destructuring data from params
   * * check if countryCode is exist
   * * if admin want to update the name
   * * if admin want to update the firstCode
   * * if admin want to update the lastCode
   * * save changes
   * * return countryCode
   */
  async updateCountryCodeService(req: any, body: any) {
    // * destructuring data from body
    const { name, firstCode, lastCode } = body;
    // * destructuring data from headers
    const { id } = req.authUser;
    // * destructuring data from params
    const { countryCodeId } = req.params;
    // * check if countryCode is exist
    const countryCode = await this.countryCode.findOne({
      where: { id: countryCodeId, adminId: id },
    });
    if (!countryCode) {
      throw new NotFoundException({
        message: 'country code not found',
        status: 404,
      });
    }

    // * if admin want to update the name
    if (name) {
      countryCode.name = name;
    }

    // * if admin want to update the firstCode
    if (firstCode) {
      countryCode.firstCode = firstCode;
    }

    // * if admin want to update the lastCode
    if (lastCode) {
      countryCode.lastCode = lastCode;
    }

    // * save changes
    await countryCode.save();

    return countryCode;
  }

  //==================================== delete countryCode =================================//
  /**
   * * destructuring data from headers
   * * destructuring data from params
   * * check if countryCode is exist
   * * delete countryCode
   */
  async deleteCountryCodeService(req: any) {
    // * destructuring data from headers
    const { id } = req.authUser;
    // * destructuring data from params
    const { countryCodeId } = req.params;
    // * check if countryCode is exist
    const countryCode = await this.countryCode.findOne({
      where: { id: countryCodeId, adminId: id },
    });
    if (!countryCode) {
      throw new NotFoundException({
        message: 'country code not found',
        status: 404,
      });
    }

    // * delete countryCode
    const deletedCountryCode = await this.countryCode.destroy({
      where: { id: countryCodeId },
    });
    if (!deletedCountryCode) {
      throw new BadRequestException({
        message: 'country code not deleted',
        status: 400,
      });
    }

    return deletedCountryCode;
  }

  //==================================== get countryCode by id =================================//
  /**
   * * destructuring data from params
   * * check if countryCode is exist
   * * return countryCode
   */
  async getCountryCodeByIdService(req: any) {
    // * destructuring data from params
    const { countryCodeId } = req.params;
    // * check if countryCode is exist
    const countryCode = await this.countryCode.findByPk(countryCodeId);
    if (!countryCode) {
      throw new NotFoundException({
        message: 'country code not found',
        status: 404,
      });
    }

    return countryCode;
  }

  //==================================== bulk import =================================//
  /** A country code is "the same" when its name matches (case does not matter). */
  async bulkImportService(body: BulkImportBodyDTO, adminId: number) {
    return runBulkImport({
      model: this.countryCode,
      rows: body.rows,
      mode: body.mode ?? 'skip',
      dryRun: body.dryRun ?? false,
      adminId,
      normalize: normalizeCountryRow,
      keyOf: countryKey,
      findExisting: async (keys) => {
        const found = await this.countryCode.findAll({
          where: { name: { [Op.in]: keys } },
          attributes: ['id', 'name'],
          raw: true,
        });
        return new Map(
          found.map((c: any) => [String(c.name).toLowerCase(), c.id as number]),
        );
      },
      forCreate: (v) => ({
        name: v.name,
        firstCode: v.firstCode,
        lastCode: v.lastCode,
      }),
      forUpdate: (v) => ({ firstCode: v.firstCode, lastCode: v.lastCode }),
    });
  }

  //==================================== get all countryCode =================================//
  /**
   * * get all countryCode
   */
  async getAllCountryCodeService() {
    // * get all countryCode
    const countryCode = await this.countryCode.findAll();
    return countryCode;
  }
}
