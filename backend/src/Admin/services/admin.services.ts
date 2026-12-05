import { BadGatewayException, BadRequestException, ForbiddenException, HttpException, HttpStatus, Injectable, InternalServerErrorException, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { timingSafeEqual } from "node:crypto";
import { Op } from "sequelize";
import { InjectModel } from "@nestjs/sequelize";
import { JwtService } from "@nestjs/jwt";
import { v2 as cloudinary } from 'cloudinary'
import * as bcrypt from "bcryptjs";
import * as env from '../../config'
import * as dto from "../../DTO";
import { Admin, CompanyCode, CountryCode, Denotion, Product, Report } from "../../DB/Schemas";
import { SendEmailService } from "../../common/services";
import UniqueString from "../../utils/generate-Unique-String";


@Injectable()
export class AdminService {
    constructor(
        @InjectModel(Admin)
        private adminModel: typeof Admin,
        @InjectModel(Product) private productModel: typeof Product,
        @InjectModel(Report) private reportModel: typeof Report,
        @InjectModel(CompanyCode) private companyCodeModel: typeof CompanyCode,
        @InjectModel(CountryCode) private countryCodeModel: typeof CountryCode,
        @InjectModel(Denotion) private denotionModel: typeof Denotion,
        private jwtService: JwtService,
        private sendEmailService: SendEmailService
    ) {
        cloudinary.config({
            cloud_name: env.CLOUD_NAME,
            api_key: env.API_KEY,
            api_secret: env.API_SECRET,
        });
    }

    //================================= sign up Admin =================================//
    /**
     * * destructuring data from body
     * * check email is already exist or not
     * * hash password
     * * generate folder id
     * * upload image to cloudinary
     * * generate token
     * * generate object for create admin
     * * create admin
     * * create token verification
     * * send email
     */
    async signUpAdminServices(req: any, body: dto.SignUpBodyDTO, file: any, inviteCode?: string) {
        this.assertInvite(inviteCode);
        // * destructuring data from body
        const { name, email, password } = body;
        // * check email is already exist or not
        const isEmailExist = await this.adminModel.findOne({ where: { email } });
        if (isEmailExist) {
            throw new BadRequestException({ message: 'Email is already exist', status: 400 });
        }

        // * hash password
        const hashedPassword = bcrypt.hashSync(password, env.SALT_ROUNDS);
        if (!hashedPassword) {
            throw new BadRequestException({ message: 'Password not hashed', status: 400 });
        }


        // * generate folder id
        const folderId = UniqueString.generateUniqueString(5)
        if (!folderId) {
            throw new BadRequestException({ message: 'Folder id not generated', status: 400 });
        }

        // * upload image to cloudinary (optional: the profile picture is not required)
        let secure_url = '';
        let public_id = '';
        if (file && env.CLOUDINARY_CONFIGURED) {
            ({ secure_url, public_id } = await cloudinary.uploader.upload(file.path, {
                folder: `${env.MAIN_FOLDER}/admins/${folderId}`
            }));
        }

        // * generate token
        const token = await this.jwtService.signAsync({ email, name }, { secret: env.SECRET_LOGIN_TOKEN, expiresIn: env.TIME_EXPIRE_TOKEN })
        if (!token) {
            throw new BadRequestException({ message: 'Token not generated', status: 400 });
        }

        // * generate object for create admin
        const adminObj = {
            name,
            email,
            password: hashedPassword,
            image: { secure_url, public_id },
            folderId,
            token,
            // without a mail server (development, tests) nobody could click the link
            isEmailVerified: !this.sendEmailService.configured && !env.IS_PRODUCTION,
        }

        // * create admin
        const admin = await this.adminModel.create(adminObj);
        if (!admin) {
            throw new BadRequestException({ message: 'Admin not created', status: 400 });
        }

        // * create token verification
        const verificationToken = await this.jwtService.signAsync({ email }, { secret: env.SECRET_VERIFICATION_TOKEN, expiresIn: env.TIME_EXPIRE_TOKEN });
        const confirmationLink = `${req.protocol}://${req.headers.host}/admin/confirm-email/${verificationToken}`

        // * send email
        const isEmailSent = await this.sendEmailService.sendEmail(email,
            'welcome to our app', `<h1>Click on the link to confirm your email</h1>
        <a href="${confirmationLink}">Confirm Email</a>`)
        if (!isEmailSent) {
            throw new InternalServerErrorException({ message: `Email is not sent ${email}.`, status: 400 })
        }

        return admin
    
    }

    //================================= verify Email Admin =================================//
    /**
     * * destructuring data from params
     * * decode token
     * * update isEmailVerified to true
     */
    async verifyEmailAdminServices(params: dto.verifyEmailPararmDTO) {
        // * destructuring data from params
        const { token } = params;
        // * decode token
        const { email } = await this.jwtService.verifyAsync(token, { secret: env.SECRET_VERIFICATION_TOKEN });
        if (!email) {
            throw new BadRequestException({ message: 'invalid token', status: 400 });
        }

        // * update isEmailVerified to true
        const admin = await this.adminModel.update({ isEmailVerified: true }, { where: { email } });
        if (!admin) {
            throw new BadRequestException({ message: 'Email not verified', status: 400 });
        }

        return admin
    
    }

    //================================= sign in Admin =================================//
    /**
     * * destructuring data from body
     * * check email is already exist or not
     * * compare password
     * * generate token
     * * update token
     * * get admin after update
     */
    async signInAdminServices(body: dto.signInBodyDTO) {
        const { email, password } = body;
        const admin = await this.adminModel.findOne({ where: { email } });

        // locked: refuse even the right password until the lock expires
        if (admin?.lockUntil && admin.lockUntil > new Date()) {
            const retryAfter = Math.ceil((admin.lockUntil.getTime() - Date.now()) / 1000);
            throw new HttpException(
                { message: `Too many failed attempts. Try again in ${Math.ceil(retryAfter / 60)} minute(s)`, status: HttpStatus.TOO_MANY_REQUESTS, code: 'ACCOUNT_LOCKED', retryAfter },
                HttpStatus.TOO_MANY_REQUESTS,
            );
        }

        // same answer for "no such admin" and "wrong password"
        const isPasswordMatch = admin ? bcrypt.compareSync(password, admin.password) : false;
        if (!isPasswordMatch) {
            if (admin) {
                const attempts = (admin.failedLoginAttempts || 0) + 1;
                const lock = attempts >= env.MAX_LOGIN_ATTEMPTS;
                await admin.update({
                    failedLoginAttempts: lock ? 0 : attempts,
                    lockUntil: lock ? new Date(Date.now() + env.LOGIN_LOCK_MINUTES * 60 * 1000) : null,
                });
            }
            throw new UnauthorizedException({ message: 'Invalid email or password', status: 401 });
        }

        if (!admin.isEmailVerified) {
            throw new ForbiddenException({ message: 'please verify your email', status: 403 });
        }

        const token = await this.jwtService.signAsync(
            { email, id: admin.id, role: admin.role },
            { secret: env.SECRET_LOGIN_TOKEN, expiresIn: env.TIME_EXPIRE_TOKEN },
        );
        await admin.update({ token, failedLoginAttempts: 0, lockUntil: null });

        return this.publicProfile(admin);
    }

    // Never send the password hash back to the client.
    private publicProfile(admin: Admin) {
        const { id, name, email, role, image, token, isEmailVerified } = admin;
        return { id, name, email, role, image, token, isEmailVerified };
    }

    private assertInvite(code?: string) {
        const expected = Buffer.from(env.ADMIN_INVITE_CODE);
        const given = Buffer.from(code || '');
        const ok = expected.length > 0 && expected.length === given.length && timingSafeEqual(expected, given);
        if (!ok) throw new ForbiddenException({ message: 'Admin sign up is invitation only', status: 403 });
    }

    //=============================== dashboard statistics =================================//
    /**
     * Numbers for the admin dashboard: totals, products by category, reports per day (zero filled),
     * most reported products and the latest reports.
     */
    async getStatsServices(days = 14) {
        const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
        const [products, reports, companyCodes, countryCodes, denotions] = await Promise.all([
            this.productModel.count(), this.reportModel.count(), this.companyCodeModel.count(),
            this.countryCodeModel.count(), this.denotionModel.count(),
        ]);

        const allProducts = await this.productModel.findAll({ attributes: ['category', 'Boycott'], raw: true });
        const byCategory = new Map<string, number>();
        const boycottSplit = new Map<string, number>();
        for (const p of allProducts as any[]) {
            byCategory.set(p.category, (byCategory.get(p.category) || 0) + 1);
            boycottSplit.set(p.Boycott, (boycottSplit.get(p.Boycott) || 0) + 1);
        }

        const recent = await this.reportModel.findAll({ where: { createdAt: { [Op.gte]: since } }, attributes: ['createdAt'], raw: true });
        const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: env.STATS_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
        const perDay = new Map<string, number>();
        for (const r of recent as any[]) {
            const key = fmt.format(new Date(r.createdAt));
            perDay.set(key, (perDay.get(key) || 0) + 1);
        }
        const reportsPerDay = [];
        for (let i = days - 1; i >= 0; i--) {
            const key = fmt.format(new Date(Date.now() - i * 24 * 60 * 60 * 1000));
            reportsPerDay.push({ date: key, count: perDay.get(key) || 0 });
        }

        const reportRows = await this.reportModel.findAll({ attributes: ['productId'], raw: true });
        const perProduct = new Map<number, number>();
        for (const r of reportRows as any[]) perProduct.set(r.productId, (perProduct.get(r.productId) || 0) + 1);
        const topIds = [...perProduct.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
        const topProducts = await this.productModel.findAll({ where: { id: topIds.map(([id]) => id) }, attributes: ['id', 'name', 'image'], raw: true });
        const topReportedProducts = topIds.map(([id, count]) => ({ ...(topProducts.find((p: any) => p.id === id) as any), reports: count }));

        const latestReports = await this.reportModel.findAll({ order: [['createdAt', 'DESC']], limit: 5, include: [{ model: Product, attributes: ['id', 'name'] }] });

        return {
            days,
            totals: { products, reports, companyCodes, countryCodes, denotions },
            productsByCategory: [...byCategory.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count).slice(0, 8),
            boycottSplit: [...boycottSplit.entries()].map(([value, count]) => ({ value, count })),
            reportsPerDay,
            topReportedProducts,
            latestReports,
        };
    }

    //=============================== update Account Admin =================================//
    /**
     * * destructuring data from headers
     * * destructure data from body
     * * check if email already exists
     * * if admin wants to update name
     * * if admin wants to update email
     * * if admin wants to update image
     * * save admin
     */
    async updateAccountAdminServices(body: dto.updateAccountBodyDTO, req: any, file: any) {
        // * destructuring data from headers
        const { id } = req.authUser
        // * destructure data from body
        const { name, email, oldPublicId } = body

        // * check if email already exists
        const admin = await this.adminModel.findByPk(id);
        if (!admin) {
            throw new NotFoundException({ message: 'admin not found', status: 404 })
        }

        // * if admin wants to update name
        if (name) {
            admin.name = name
        }

        // * if admin wants to update email
        if (email) {
            if (admin.email === email) {
                throw new BadRequestException({ message: 'this email the same as the old email', status: 400 })
            }

            const checkEmail = await this.adminModel.findOne({ where: { email } });
            if (checkEmail) {
                throw new BadGatewayException({ message: 'email already exists, please enter another email', status: 400 })
            }
            admin.email = email
        }

        // * if admin wants to update image
        if (oldPublicId) {
            if (!req.file.path) {
                throw new BadRequestException({ message: 'please upload image', status: 400 })
            }
            const newPublicId = oldPublicId.split(`${admin.folderId}/`)[1]
            const { secure_url, public_id } = await cloudinary.uploader.upload(file.path, {
                folder: `${env.MAIN_FOLDER}/admins/${admin.folderId}`,
                public_id: newPublicId
            })
            admin.image = { secure_url, public_id }
        }

        // * save admin
        await admin.save()

        return this.publicProfile(admin)
    
    }
    //=============================== get data Admin =================================//
    /**
     * * destructuring data from headers
     * * check if email already exists
     */
    async getDataAdminServices(req: any) {
        // * destructuring data from headers
        const { id } = req.authUser

        // * check if email already exists
        const admin = await this.adminModel.findByPk(id, { attributes: ['name', 'email', 'image', 'role'] })
        if (!admin) {
            throw new NotFoundException({ message: 'admin not found', status: 404 })
        }

        return admin
    
    }
    //=================================== delete Account Admin =================================//
    /**
     * * destructuring data from headers
     * * check if email already exists
     */
    async deleteAccountAdminServices(req: any) {
        // * destructuring data from headers
        const { id } = req.authUser

        // * check if email already exists
        const admin = await this.adminModel.destroy({ where: { id } })
        if (!admin) {
            throw new NotFoundException({ message: 'admin not deleted', status: 404 })
        }

        return admin
    
    }
}