import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/sequelize";
import { CompanyCode } from "../../DB/Schemas";


@Injectable()
export class CompanyCodeService {
    constructor(
        @InjectModel(CompanyCode)
        private companyCodeModel: typeof CompanyCode,
    ) { }

    //============================== create companyCode ==============================//
    /**
     * * destructuring the request body
     * * destructuring the data from headers
     * * creating the company code
     */
    async createCompanyCodeService(req: any) {
        // * destructuring the request body
        const { name, barcodeNumber } = req.body
        // * destructuring the data from headers
        const { id } = req.authUser
        // * creating the company code
        const companyCode = await this.companyCodeModel.create({
            name,
            barcodeNumber,
            adminId: id
        });
        if (!companyCode) {
            throw new BadRequestException({ message: 'Company code not created', status: 400 });
        }

        return companyCode;
    
    }

    //============================== update companyCode ==============================//
    /**
     * * destructuring the request body
     * * destructuring the data from headers
     * * destructuring the company code id from the request params
     * * checking if the company code exists
     * * if admin want to update the company code name
     * * if admin want to update the company code barcode number
     * * saving the company code
     */
    async updateCompanyCodeService(req) {
        // * destructuring the request body
        const { name, barcodeNumber } = req.body
        // * destructuring the data from headers
        const { id } = req.authUser
        // * destructuring the company code id from the request params
        const { companyCodeId } = req.params
        // * checking if the company code exists
        const companyCode = await this.companyCodeModel.findOne({
            where: {
                id: companyCodeId,
                adminId: id
            }
        });
        if (!companyCode) {
            throw new NotFoundException({ message: 'Company code not found', status: 404 });
        }

        // * if admin want to update the company code name
        if (name) {
            companyCode.name = name
        }

        // * if admin want to update the company code barcode number
        if (barcodeNumber) {
            companyCode.barcodeNumber = barcodeNumber
        }

        // * saving the company code
        await companyCode.save()

        return companyCode;
    
    }

    //============================== delete companyCode ==============================//
    /**
     * * destructuring the data from headers
     * * destructuring the company code id from the request params
     * * delete company code
     */
    async deleteCompanyCodeService(req) {
        // * destructuring the data from headers
        const { id } = req.authUser
        // * destructuring the company code id from the request params
        const { companyCodeId } = req.params
        // * delete company code
        const companyCode = await this.companyCodeModel.destroy({ where: { id: companyCodeId, adminId: id } });
        if (!companyCode) {
            throw new BadRequestException({ message: 'Company code not deleted', status: 400 });
        }

        return companyCode;
    
    }

    //============================== get companyCode by id ==============================//
    /**
     * * destructuring the company code id from the request params
     * * get company code by id
     */
    async getCompanyCodeByIdService(req) {
        // * destructuring the data from params
        const { companyCodeId } = req.params
        // * get company code by id
        const companyCode = await this.companyCodeModel.findOne({ where: { id: companyCodeId } });
        if (!companyCode) {
            throw new NotFoundException({ message: 'Company code not found', status: 404 });
        }

        return companyCode;
    
    }
    //============================== get all companyCode ==============================//
    /**
     * * get all company code
     */
    async getAllCompanyCodeService() {
        // * get all company code
        const companyCode = await this.companyCodeModel.findAll();

        return companyCode;
    
    }
}
