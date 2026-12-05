import { Op } from 'sequelize';
import { ProductService } from './product.services';

function makeService() {
    const productModel: any = {
        findAll: jest.fn(async () => [{ id: 1 }]),
        findAndCountAll: jest.fn(async () => ({ rows: [{ id: 1 }, { id: 2 }], count: 45 })),
    };
    return { service: new ProductService({} as any, productModel), productModel };
}

describe('ProductService.getAllProductServices', () => {
    it('without `page` returns everything in one array (the mobile app depends on it)', async () => {
        const { service, productModel } = makeService();
        const result = await service.getAllProductServices({});
        expect(productModel.findAll).toHaveBeenCalled();
        expect(productModel.findAndCountAll).not.toHaveBeenCalled();
        expect(result).toEqual({ products: [{ id: 1 }] });
    });

    it('with `page` returns that page and the paging meta', async () => {
        const { service, productModel } = makeService();
        const result: any = await service.getAllProductServices({ page: 3, size: 10 });
        expect(productModel.findAndCountAll).toHaveBeenCalledWith(expect.objectContaining({ limit: 10, offset: 20 }));
        expect(result.meta).toEqual({ total: 45, page: 3, pages: 5 });
    });

    it('builds the filters and escapes LIKE wildcards in the search text', async () => {
        const { service, productModel } = makeService();
        await service.getAllProductServices({ q: '100%_off', category: 'food', country: 'USA', boycott: 'yes' });
        const { where } = productModel.findAll.mock.calls[0][0];
        expect(where.name[Op.like]).toBe('%100\\%\\_off%');
        expect(where).toMatchObject({ category: 'food', country: 'USA', Boycott: 'yes' });
    });

    it('sorts by name or rate when asked, newest first otherwise', async () => {
        const { service, productModel } = makeService();
        await service.getAllProductServices({ sort: 'name' });
        await service.getAllProductServices({ sort: 'rate' });
        await service.getAllProductServices({});
        const orders = productModel.findAll.mock.calls.map((c: any) => c[0].order);
        expect(orders[0]).toEqual([['name', 'ASC']]);
        expect(orders[1][0]).toEqual(['rate', 'DESC']);
        expect(orders[2]).toEqual([['id', 'DESC']]);
    });
});
