import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/sequelize";
import { Product, Report } from "../../DB/Schemas";
import { addReportBodyDTO, updateReportBodyDTO, PaginationQueryDTO } from "../../DTO";

@Injectable()
export class ReportService {
    constructor(
        @InjectModel(Report)
        private reportModel: typeof Report,
        @InjectModel(Product)
        private productModel: typeof Product,
        // @InjectModel(User)
        // private userModel: typeof User,
    ) { }


    //================================= create report =================================//
    /**
     * * destructuring data from body
     * * destructuring data from headers
     * * check if product is exist
     * * check if user is exist
     * * create object report
     * * create report
     */
    async createReportService(/*req: any,*/ body: addReportBodyDTO) {
        // * destructuring data from body
        const { message, productId } = body;
        // * destructuring data from headers
        // const { id } = req.authUser
        // * check if product is exist
        const product = await this.productModel.findByPk(productId);
        if (!product) {
            throw new NotFoundException({ message: 'Product not found', status: 404 });
        }

        // * check if user is exist
        // const user = await this.userModel.findByPk(id);
        // if (!user) {
        //     throw new NotFoundException({ message: 'User not found', status: 404 });
        // }
        // * create object report
        const reportObj = {
            message,
            productId,
            // userId: id,
            // emailUser: user.email,
            // username: user.name
        }

        // * create report
        const report = await this.reportModel.create(reportObj);
        if (!report) {
            throw new NotFoundException({ message: 'Report not created', status: 404 });
        }

        return report;

    
    }
    //=============================== update report ================================//
    /**
     * * destructuring data from body
     * * destructuring data from headers
     * * destructuring data from params
     * * update report
     */
    async updateReportService(req: any, body: updateReportBodyDTO) {
        // * destructuring data from body
        const { message } = body;
        // * destructuring data from headers
        // const { id } = req.authUser;
        // * destructuring data from params
        const { reportId } = req.params;
        // * update report
        const report = await this.reportModel.update({ message }, { where: { id: reportId, /*userId: id*/ } });
        if (!report) {
            throw new NotFoundException({ message: 'Report not updated', status: 404 });
        }

        return report
    
    }

    //============================== delete report ================================//
    /**
     * * destructuring data from headers
     * * destructuring data from params
     * * delete report
     */
    async deleteReportService(req: any) {
        // * destructuring data from params
        const { reportId } = req.params;
        // * delete report
        const report = await this.reportModel.destroy({ where: { id: reportId, /*userId: id*/ } });
        if (!report) {
            throw new NotFoundException({ message: 'Report not deleted', status: 404 });
        }

        return report
    
    }

    //============================= get report by id ===============================//
    /**
     * * destructuring data from headers
     * * destructuring data from params
     * * get report by id
     */
    async getReportByIdService(req: any) {
        // * destructuring data from headers
        // const { id } = req.authUser
        // * destructuring data from params
        const { reportId } = req.params;

        // * get report by id
        const report = await this.reportModel.findOne({ where: { id: reportId } });
        if (!report) {
            throw new NotFoundException({ message: 'Report not found', status: 404 });
        }

        return report
    
    }

    //============================== get all reports for spcific product ================================//
    /**
     * * destructuring data from params
     * * check if product is exist
     * * get all reports for specific product
     */
    async getAllReportsByProductIdService(req: any) {
        // * destructuring data from params
        const { productId } = req.params;

        // * check if product is exist
        const product = await this.productModel.findByPk(productId);
        if (!product) {
            throw new NotFoundException({ message: 'Product not found', status: 404 });
        }

        // * get all reports for specific product
        const reports = await this.reportModel.findAll({ where: { productId }, include: [Product/*, User*/] });
        if (reports.length === 0) {
            throw new NotFoundException({ message: 'Reports not found', status: 404 });
        }

        return reports
    
    }

    //================================= get all reports =================================//
    /** Newest first. Without `page` it returns every report (old behaviour); with `page` it returns one page + meta. */
    async getAllReportsService(req: any, query: PaginationQueryDTO = {}) {
        const { page, size = 20 } = query;
        const base = { include: [Product], order: [['createdAt', 'DESC']] as any };
        if (!page) return { reports: await this.reportModel.findAll(base) };
        const { rows, count } = await this.reportModel.findAndCountAll({ ...base, limit: size, offset: (page - 1) * size, distinct: true });
        return { reports: rows, meta: { total: count, page, pages: Math.max(1, Math.ceil(count / size)) } };
    }
}
